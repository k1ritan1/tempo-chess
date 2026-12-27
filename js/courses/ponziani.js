import {t} from '../language.js';
const lines = [
  'e4 e5 Nf3 Nc6 c3 d5 Qa4 Bd7 exd5 Nd4 Qd1',
  'e4 e5 Nf3 Nc6 c3 d5 Qa4 f6 Bb5 Ne7 d3',
  'e4 e5 Nf3 Nc6 c3 d5 Qa4 dxe4 Nxe5 Qd5 Nxc6',
  'e4 e5 Nf3 Nc6 c3 Nf6 d4 Nxe4 d5 Ne7 Nxe5',
  'e4 e5 Nf3 Nc6 c3 Nf6 d4 exd4 e5 Nd5 cxd4',
  'e4 e5 Nf3 Nc6 c3 Bc5 d4 exd4 cxd4 Bb4+ Nc3',
  'e4 e5 Nf3 Nc6 c3 d6 d4 Nf6 Bd3',
  'e4 e5 Nf3 Nc6 c3 f5 d4 fxe4 Nxe5',
].map(path=>({moves:path.split(' ')}));
export default {
  id:'ponziani', color:'white', lines,
  tiers:[{name:t('Основы','Basics'),count:3},{name:t('Весь курс','Full course'),count:lines.length}]
};
