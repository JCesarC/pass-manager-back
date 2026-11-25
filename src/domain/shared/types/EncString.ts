export interface EncString {
  v: 1;
  alg: 'A256GCM';
  iv: string;
  ct: string;
}
