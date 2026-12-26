// Morph weights of body-f.glb and body-m.glb for a person. Written by tools/export_body_web.py of MetaShape.
// An illustration from the entered measures, not a prediction of how a person will look. Adults only.
const DATA = {"female":{"muscle":[12.5,15.4,20.0],"fatIndex":5.5,"volume":[47.5177,-9.8781,28.8957,4.5391,2.0128,-1.1682,49.7315,0.8213,-3.1436,-0.656,-0.2151,0.3761,-7.2732,5.3734,1.985,0.7958,-0.3448,21.6805,0.1609,-0.017,-0.0406,3.2876,0.2805,-0.291,1.9916,0.4772,-0.747,17.303,-0.0039,0.0221,-0.0014,0.0038,-0.0107,0.4228,-0.0976,-0.0202,-0.0446,0.0438,-1.4542,0.0015,-0.0003,0.0215,-0.2886,-0.0041,0.0537,-0.0824,-0.0177,0.1431,-1.268,0.0929,0.0322,0.0327,-0.0766,2.4571,-0.0021,-0.01,-0.0441,0.8796,-0.0137,-0.0519,0.5547,0.0407,-0.1613,3.9227,-0.0004,0.0011,-0.0059,0.0765,-0.005,-0.0077,0.0452,0.0061,-0.0231,0.5737,-0.0029,0.0081,0.1823,0.009,-0.1152,0.418,-0.0144,0.1797,-0.1133,2.0206],"tall":[1.5911,-0.0,-0.0,-0.0011,0.0001,-0.0098,0.7232]},"male":{"muscle":[15.0,18.9,25.0],"fatIndex":3.8,"volume":[62.3188,-7.4366,32.0263,6.5287,6.4699,-2.3876,61.2279,0.3349,-2.051,-0.3491,-0.4412,0.3287,-5.8159,6.4876,2.556,2.2631,-0.7926,22.469,0.4817,0.1272,-0.0951,4.3113,1.0873,-0.4662,4.5782,0.3733,-1.7226,19.803,-0.0,0.0081,-0.0005,0.0068,-0.0136,0.1828,-0.1152,-0.0324,-0.0978,0.1348,-1.0405,-0.0108,0.0054,0.0329,-0.152,-0.023,-0.0068,-0.2957,-0.0066,0.1382,-1.0431,0.2741,0.0679,0.1466,-0.3751,2.6664,0.0157,-0.0004,-0.1732,1.0552,0.0704,-0.1319,0.9433,0.0138,-0.2514,3.7739,-0.001,-0.0008,-0.0208,0.1975,-0.0103,0.0012,0.0431,-0.0137,-0.0058,0.6935,0.0058,-0.0595,0.4919,0.0187,-0.2378,0.7572,-0.0123,0.1348,-0.2952,2.123],"tall":[1.7295,0.0001,-0.0,0.0,0.0001,-0.0288,0.724]}};
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

function volume(sex, w) {            // litres at scale 1, exact for the skin under the clothes too
  const v = [1, ...w], c = DATA[sex].volume;
  let sum = 0, n = 0;
  for (let i = 0; i < 7; i++) for (let j = i; j < 7; j++) for (let k = j; k < 7; k++) sum += c[n++] * v[i] * v[j] * v[k];
  return sum;
}
const tall = (sex, w) => w.reduce((sum, x, i) => sum + x * DATA[sex].tall[i + 1], DATA[sex].tall[0]);

/** sex "female" or "male", age in years, height in cm, weight in kg, fat in %.
 *  Returns morph weights in the order of the file, the scale of the model, and whether a limit was reached. */
export function bodyFor({ sex, age, height, weight, fat }) {
  const d = DATA[sex], square = (height / 100) ** 2, fatMass = weight * fat / 100;
  const lean = (weight - fatMass - 10.4 * Math.log(Math.max(fatMass / square / d.fatIndex, 1))) / square;
  const [low, middle, high] = d.muscle;
  const muscle = clamp(lean < middle ? (lean - middle) / (middle - low) : (lean - middle) / (high - middle), -1, 1);
  const years = (clamp(age, 25, 90) - 34.75) / (90 - 34.75);
  const size = clamp((height / 100 - d.tall[0]) / d.tall[6], -1, 1);
  const target = fatMass / 0.9 + (weight - fatMass) / 1.1;       // litres, Siri 1961
  const at = (f) => [Math.max(-f, 0), Math.max(f, 0), Math.max(-muscle, 0), Math.max(muscle, 0), years, size];
  const litres = (f) => volume(sex, at(f)) * (height / 100 / tall(sex, at(f))) ** 3;
  let a = -1, b = 1.3;
  const limited = litres(a) > target || litres(b) < target;
  for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (litres(m) < target) a = m; else b = m; }
  const weights = at((a + b) / 2);
  return { weights, scale: height / 100 / tall(sex, weights), limited };
}
