import {profile as localStorage} from './profile.js';
// ts-fsrs 5.2.3, shared by the guided course and the position trainer.
import { createEmptyCard, fsrs, Rating } from "../vendor/fsrs.mjs";
import { Chess } from "../vendor/chess.js";
import { persist } from "./backup.js";

const scheduler = fsrs({ enable_short_term: false, enable_fuzz: false });
const position = (game) => game.fen().split(" ").slice(0, 4).join(" ");
export function memory(course) {
  const storage = "tempo:" + course.id;
  const stats = JSON.parse(localStorage.getItem(storage) || "{}");
  stats.cards ??= {};
  stats.errors ??= {};
  stats.total ??= 0;
  stats.correct ??= 0;
  stats.days ??= {};
  const paths = new Map();
  const alternatives = new Map();
  const keys = course.lines.map((line, index) => {
    const game = new Chess(line.moves.startFen);
    return line.moves.map((san, ply) => {
      const fen = position(game);
      const key = fen + " " + san;
      if (game.turn() === (line.color || course.color)[0]) {
        if (!paths.has(key)) paths.set(key, []);
        paths.get(key).push({ index, ply });
        if (!alternatives.has(fen)) alternatives.set(fen, new Set());
        alternatives.get(fen).add(san);
      }
      game.move(san);
      return key;
    });
  });
  function save() {
    persist(storage, JSON.stringify(stats));
  }
  function record(index, ply, result) {
    const key = keys[index][ply];
    const now = Date.now();
    const old = stats.cards[key];
    if (result === "learn") {
      if (!old) stats.cards[key] = { index, ply, due: now };
    } else {
      stats.total++;
      const correct = result === "good";
      if (correct) {
        stats.correct++;
        delete stats.errors[key];
      } else stats.errors[key] = { index, ply };
      const previous = old?.fsrs;
      if (!previous || old.due <= now || (!correct && !old.failed)) {
        const card = scheduler.next(
          previous || createEmptyCard(),
          new Date(now),
          correct ? Rating.Good : Rating.Again,
        ).card;
        stats.cards[key] = {
          index,
          ply,
          fsrs: card,
          due: card.due.getTime(),
          failed: !correct,
        };
        if (correct) {
          const day = new Date().toLocaleDateString("sv-SE");
          stats.days[day] = (stats.days[day] || 0) + 1;
        }
      }
    }
    save();
  }
  function pending(ids) {
    const allowed = new Set(ids);
    const result = [];
    for (const key of new Set([
      ...Object.keys(stats.errors),
      ...Object.keys(stats.cards),
    ])) {
      const due = stats.errors[key] ? 0 : stats.cards[key].due;
      if (due > Date.now()) continue;
      const path = paths.get(key)?.find((p) => allowed.has(p.index));
      if (path) result.push([key, { ...path, due }]);
    }
    return result.sort((a, b) => a[1].due - b[1].due);
  }
  function reset() {
    for (const key of Object.keys(stats)) delete stats[key];
    Object.assign(stats, {cards:{},errors:{},total:0,correct:0,days:{}});
    save();
  }
  function scheduleLine(index, due) {
    keys[index].forEach((key, ply) => {
      if (paths.has(key)) stats.cards[key] ??= {index, ply, due};
    });
  }
  function lineDue(index) {
    const dates = keys[index]
      .filter((key) => paths.has(key))
      .map((key) => stats.errors[key] ? 0 : stats.cards[key]?.due ?? 0);
    return Math.min(...dates);
  }
  function streak() {
    const date = new Date();
    if (!stats.days[date.toLocaleDateString("sv-SE")])
      date.setDate(date.getDate() - 1);
    let count = 0;
    while (stats.days[date.toLocaleDateString("sv-SE")]) {
      count++;
      date.setDate(date.getDate() - 1);
    }
    return count;
  }
  return {
    reset, scheduleLine, course,
    paths,
    alternatives,
    stats,
    save,
    record,
    pending,
    lineDue,
    streak,
    keys,
    has: (game, san) => alternatives.get(position(game))?.has(san),
  };
}
