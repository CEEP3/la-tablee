// Les morceaux de Three.js utilisés par la vue 3D du Grand Prix.
// `npm run construire` en fait un seul petit fichier, vendor/trois.js (servi sur /vendor/trois.js).
export {
  WebGLRenderer, Scene, PerspectiveCamera, Fog, Color, HemisphereLight, DirectionalLight,
  Group, Mesh, Sprite, SpriteMaterial, MeshLambertMaterial, MeshBasicMaterial,
  BoxGeometry, CylinderGeometry, PlaneGeometry, CircleGeometry, SphereGeometry, ConeGeometry, BufferGeometry, BufferAttribute,
  CanvasTexture, RepeatWrapping, SRGBColorSpace, DoubleSide, Vector3, Vector2,
  MeshStandardMaterial, MeshPhongMaterial, LatheGeometry, TorusGeometry, SpotLight, PointLight, AmbientLight,
  ACESFilmicToneMapping, PCFSoftShadowMap, CapsuleGeometry,
} from 'three';
