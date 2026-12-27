import {t} from '../language.js';
const lines = [
  'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6',
  'e4 e6 d4 d5 exd5 exd5 Nf3 Nf6 Bd3 Bd6',
  'e4 e6 d4 d5 Nc3 Nf6 e5 Nfd7 f4 c5',
  'e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7',
  'e4 e6 d4 d5 Nd2 c5 exd5 exd5 Ngf3 Nc6',
  'e4 e6 d3 d5 Nd2 Nf6 Ngf3 c5',
].map(path=>({moves:path.split(' ')}));
export default {
  id:'french-black', color:'black', lines,
  tiers:[{name:t('Основы','Basics'),count:3},{name:t('Весь курс','Full course'),count:lines.length}]
};
