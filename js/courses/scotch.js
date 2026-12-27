import {t} from '../language.js';
const lines = [
  'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3',
  'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5',
  'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Qh4 Nc3 Bb4 Be2',
  'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nxd4 Qxd4 d6 Nc3',
  'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 d6 Nc3 Nf6 Be2',
  'e4 e5 Nf3 Nc6 d4 d6 dxe5 dxe5 Qxd8+',
].map(path=>({moves:path.split(' ')}));
export default {
  id:'scotch', color:'white', lines,
  tiers:[{name:t('Основы','Basics'),count:3},{name:t('Весь курс','Full course'),count:lines.length}]
};
