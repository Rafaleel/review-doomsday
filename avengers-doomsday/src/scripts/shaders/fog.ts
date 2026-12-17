// GLSL ES 1.00 (funciona no contexto WebGL2 do OGL 1.x, que não converte shaders).
export const vertex = /* glsl */ `
attribute vec2 position;
attribute vec2 uv;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

export const fragment = /* glsl */ `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

varying vec2 vUv;
uniform float uTime;
uniform vec2 uRes;
uniform vec3 uGlow;
uniform vec3 uBg;
uniform float uScroll;
uniform vec2 uMouse;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(17.1, 9.2);
    a *= 0.5;
  }
  return v;
}

float fbm3(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(17.1, 9.2);
    a *= 0.5;
  }
  return v;
}

// Poeira em suspensão: um ponto fraco por célula, deriva lenta e cintilação suave.
float dust(vec2 p, float scale, float speed) {
  vec2 g = p * scale + vec2(uTime * speed * 0.3, uTime * speed);
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float h = hash(id);
  vec2 off = (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * 0.6;
  float d = length(f - off);
  float tw = 0.5 + 0.5 * sin(uTime * (0.4 + h) + h * 40.0);
  return smoothstep(0.09, 0.0, d) * step(0.82, h) * tw;
}

void main() {
  float aspect = uRes.x / uRes.y;
  vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
  float t = uTime * 0.02;

  // Névoa: fBm com domain warping, desloca devagar com o scroll (paralaxe).
  vec2 q = p * 1.3 + vec2(0.0, uScroll * 0.9);
  vec2 w = vec2(fbm(q + vec2(t, 0.0)), fbm(q + vec2(5.2, 1.3) - vec2(0.0, t)));
  float f = fbm(q + 1.6 * (w - 0.5) + vec2(t * 0.5));
  float fog = smoothstep(0.22, 0.78, f);

  // Feixes de luz falsos: ruído angular a partir de uma fonte fora da tela (superior esquerda).
  vec2 L = vec2(-0.75 * aspect, 0.7) + uMouse * 0.03 + vec2(sin(uTime * 0.07), cos(uTime * 0.05)) * 0.03;
  vec2 d = p - L;
  float dist = length(d);
  float ang = atan(d.y, d.x);
  float r = fbm3(vec2(ang * 3.0 + t * 2.0, uScroll * 0.6 + t));
  float rays = smoothstep(0.35, 0.9, r) * exp(-dist * 1.3);
  rays *= 0.4 + 0.6 * fog;

  vec3 col = uBg;
  col += uGlow * (fog * 0.17 + rays * 0.24);
  col += vec3(0.55, 0.62, 0.6) * rays * 0.025;

  // Duas camadas de poeira (profundidades diferentes).
  float ds = dust(p, 18.0, 0.012) * 0.10 + dust(p + 4.7, 34.0, 0.02) * 0.06;
  col += mix(vec3(0.7, 0.78, 0.75), uGlow, 0.4) * ds;

  // Dithering de 1/255 contra banding nos escuros.
  col += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}
`;
