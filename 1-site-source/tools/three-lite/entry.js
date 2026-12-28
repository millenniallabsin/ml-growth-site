// Only the parts of three.js that src/gl.js uses. Rebuild assets/vendor/three-lite.js with tools/three-lite/build.sh
// whenever gl.js starts using a new THREE.* name (the page will throw "THREE.X is not a constructor" otherwise).
export {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Group, LinearMipmapLinearFilter, MathUtils, Mesh, NoBlending, OrthographicCamera, PerspectiveCamera,
  PlaneGeometry, Points, Quaternion, Scene, ShaderMaterial, TextureLoader, Vector2, Vector3, WebGLRenderTarget, WebGLRenderer
} from 'three';
