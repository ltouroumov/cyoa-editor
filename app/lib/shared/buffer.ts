export const bufferToHex = (buffer: ArrayBuffer): string => {
  const buf = new Uint8Array(buffer);
  const acc = [];
  for (let i = 0; i < buf.length; i++) {
    acc.push(buf[i].toString(16).padStart(2, '0'));
  }
  return acc.join('');
};

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8');

export const stringToBuffer = (value: string): Uint8Array<ArrayBuffer> => {
  return new Uint8Array(textEncoder.encode(value));
};
export const bufferToString = (buffer: ArrayBuffer) => {
  return textDecoder.decode(buffer);
};
