import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import type { Settings } from "../config/Settings";
export class Renderer {
  gl: T.WebGLRenderer;
  target = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1),
  });
  post = new T.ShaderMaterial({
    uniforms: {
      frame: { value: this.target.texture },
      depthMap: { value: this.target.depthTexture },
      pixel: { value: new T.Vector2() },
      bloom: { value: true },
      ao: { value: false },
    },
    vertexShader:
      "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: `varying vec2 v;
uniform sampler2D frame,depthMap;
uniform vec2 pixel;
uniform bool bloom,ao;
void main(){
vec3 col=texture2D(frame,v).rgb;
float d=texture2D(depthMap,v).x;
float occ=0.;
for(int i=0;i<8;i++){
float a=float(i)*.785398;
vec2 dir=vec2(sin(a),cos(a))*pixel;
if(bloom)col+=max(texture2D(frame,v+dir*4.).rgb-.8,0.)*.065;
if(ao){
float h=(d-texture2D(depthMap,v+dir*6.).x)/max(.00001,1.-d);
occ+=smoothstep(.002,.04,h)*(1.-smoothstep(.04,.25,h));}
}
gl_FragColor=vec4(col*(1.-occ*.045),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  });
  quad = new FullScreenQuad(this.post);
  constructor(canvas: HTMLCanvasElement) {
    const context = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
    });
    if (!context)
      throw Error(
        "WebGL 2 unavailable. Enable hardware acceleration or try a recent desktop browser.",
      );
    const gl = (this.gl = new T.WebGLRenderer({ canvas, context }));
    gl.outputColorSpace = T.SRGBColorSpace;
    gl.toneMapping = T.ACESFilmicToneMapping;
    gl.shadowMap.type = T.PCFSoftShadowMap;
    gl.shadowMap.autoUpdate = false;
    gl.info.autoReset = false;
    if (gl.extensions.has("EXT_color_buffer_float"))
      this.target.texture.type = T.HalfFloatType;
  }
  resize(s: Settings) {
    const gl = this.gl;
    gl.setPixelRatio((Math.min(1.5, devicePixelRatio) * s.resolution) / 100);
    gl.setSize(innerWidth, innerHeight, false);
    const samples = s.aa ? Math.min(4, gl.capabilities.maxSamples) : 0;
    if (this.target.samples !== samples) {
      this.target.dispose();
      this.target.samples = samples;
    }
    this.target.setSize(gl.domElement.width, gl.domElement.height);
    this.post.uniforms.pixel.value.set(
      1 / this.target.width,
      1 / this.target.height,
    );
    this.post.uniforms.ao.value = s.ao;
    this.post.uniforms.bloom.value = s.bloom;
    gl.shadowMap.enabled = s.shadow !== "Off";
    gl.shadowMap.needsUpdate = true;
    gl.toneMappingExposure = s.brightness * 0.0115;
  }
  render(scene: T.Scene, camera: T.Camera) {
    const gl = this.gl;
    gl.info.reset();
    gl.setRenderTarget(this.target);
    gl.render(scene, camera);
    gl.setRenderTarget(null);
    this.quad.render(gl);
  }
  dispose() {
    this.quad.dispose();
    this.post.dispose();
    this.target.dispose();
    this.gl.dispose();
  }
}
