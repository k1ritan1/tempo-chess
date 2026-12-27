import {t} from '../language.js';
const lines = [
  'd4 d5 Bf4 Nf6 e3 e6 Nf3 Bd6 Bg3',
  'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2',
  'd4 d5 Bf4 c5 e3 Nc6 c3 Qb6 Qb3',
  'd4 d5 Bf4 Bf5 e3 e6 c4',
  'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2',
  'd4 Nf6 Bf4 e6 e3 b6 Nf3 Bb7 Bd3',
].map(path=>({moves:path.split(' ')}));
export default {
  id:'london', color:'white', lines,
  tiers:[{name:t('Основы','Basics'),count:3},{name:t('Весь курс','Full course'),count:lines.length}]
};
