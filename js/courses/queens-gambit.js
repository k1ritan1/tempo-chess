import {t} from '../language.js';
const lines = [
  'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3',
  'd4 d5 c4 e6 Nc3 c6 Nf3 Nf6 e3',
  'd4 d5 c4 dxc4 e3 Nf6 Bxc4 e6 Nf3',
  'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4',
  'd4 d5 c4 e5 dxe5 d4 Nf3 Nc6 a3',
  'd4 d5 c4 Nc6 Nf3 Bg4 cxd5',
].map(path=>({moves:path.split(' ')}));
export default {
  id:'queens-gambit', color:'white', lines,
  tiers:[{name:t('Основы','Basics'),count:3},{name:t('Весь курс','Full course'),count:lines.length}]
};
