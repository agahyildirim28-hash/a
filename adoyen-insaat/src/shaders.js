// GLSL shaders for the "smart building" units.
// The window light uses the warm amber (--accent-warm ≈ #F5A623) — the brand
// red stays confined to UI/text accents and never appears in the building.

export const vertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPosition;
  varying vec3 vNormal;

  void main() {
    vUv = uv;
    vNormal = normalize(mat3(modelMatrix) * normal);

    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;

    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const fragmentShader = /* glsl */ `
  // Mirrors CONFIG.pulseSpeed in src/script.js — keep the two in sync.
  #define PULSE_SPEED 0.6

  uniform float uWindowLit;
  uniform float uPulsePhase;
  uniform float uTime;
  uniform vec3 uCameraPosition;

  varying vec2 vUv;
  varying vec3 vWorldPosition;
  varying vec3 vNormal;

  void main() {
    // Concrete / steel base: dark cool grey-blue.
    vec3 concreteColor = vec3(0.09, 0.10, 0.12);

    // The window region lives in a UV band on the front face only —
    // every other face carries uv = (0, 0) and always reads as facade.
    float bandX = step(0.16, vUv.x) * (1.0 - step(0.84, vUv.x));
    float bandY = step(0.28, vUv.y) * (1.0 - step(0.80, vUv.y));
    float windowMask = bandX * bandY;

    // Periodic "smart sensor" flicker per unit.
    float pulse = 0.5 + 0.5 * sin(uTime * PULSE_SPEED + uPulsePhase);
    vec3 lightColor = mix(
      vec3(0.15, 0.16, 0.19),
      vec3(0.96, 0.65, 0.14),
      uWindowLit * pulse
    );

    // Very soft directional shading so the facades keep their form.
    float facade = 0.82 + 0.18 * max(dot(normalize(vNormal), normalize(vec3(0.35, 0.7, 0.6))), 0.0);

    // Depth fade away from the camera.
    float dist = distance(vWorldPosition, uCameraPosition);
    float depth = 1.0 - smoothstep(8.0, 20.0, dist);
    depth = mix(0.55, 1.0, depth);

    vec3 color = mix(concreteColor * facade, lightColor, windowMask) * depth;
    gl_FragColor = vec4(color, 1.0);
  }
`;
