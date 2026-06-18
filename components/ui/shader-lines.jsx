"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

import { cn } from "@/lib/utils";

const VERTEX_SHADER = `
  void main() {
    gl_Position = vec4(position, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  #define TWO_PI 6.2831853072
  #define PI 3.14159265359

  precision highp float;
  uniform vec2 resolution;
  uniform float time;
    
  float random (in float x) {
      return fract(sin(x)*1e4);
  }
  float random (vec2 st) {
      return fract(sin(dot(st.xy,
                           vec2(12.9898,78.233)))*
          43758.5453123);
  }
  
  varying vec2 vUv;

  void main(void) {
    vec2 uv = (gl_FragCoord.xy * 2.0 - resolution.xy) / min(resolution.x, resolution.y);
    
    vec2 fMosaicScal = vec2(4.0, 2.0);
    vec2 vScreenSize = vec2(256,256);
    uv.x = floor(uv.x * vScreenSize.x / fMosaicScal.x) / (vScreenSize.x / fMosaicScal.x);
    uv.y = floor(uv.y * vScreenSize.y / fMosaicScal.y) / (vScreenSize.y / fMosaicScal.y);       
      
    float t = time*0.06+random(uv.x)*0.4;
    float lineWidth = 0.0008;

    vec3 color = vec3(0.0);
    for(int j = 0; j < 3; j++){
      for(int i=0; i < 5; i++){
        color[j] += lineWidth*float(i*i) / abs(fract(t - 0.01*float(j)+float(i)*0.01)*1.0 - length(uv));        
      }
    }

    gl_FragColor = vec4(color[2],color[1],color[0],1.0);
  }
`;

export function ShaderAnimation({ className }) {
  const containerRef = useRef(null);
  const sceneRef = useRef({
    animationId: null,
    geometry: null,
    material: null,
    renderer: null,
    resizeObserver: null,
  });

  useEffect(() => {
    let disposed = false;

    function init() {
      if (disposed || !containerRef.current) {
        return;
      }

      const container = containerRef.current;
      const camera = new THREE.Camera();
      const scene = new THREE.Scene();
      const geometry = new THREE.PlaneGeometry(2, 2);
      const uniforms = {
        resolution: { value: new THREE.Vector2(1, 1) },
        time: { value: 1 },
      };
      const material = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
      });
      const mesh = new THREE.Mesh(geometry, material);
      const renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: false,
        powerPreference: "high-performance",
      });

      camera.position.z = 1;
      scene.add(mesh);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      container.replaceChildren(renderer.domElement);

      function resize() {
        const rect = container.getBoundingClientRect();
        const width = Math.max(1, Math.floor(rect.width));
        const height = Math.max(1, Math.floor(rect.height));

        renderer.setSize(width, height);
        uniforms.resolution.value.set(
          renderer.domElement.width,
          renderer.domElement.height
        );
      }

      const resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(container);
      resize();

      function animate() {
        uniforms.time.value += 0.05;
        renderer.render(scene, camera);
        sceneRef.current.animationId = window.requestAnimationFrame(animate);
      }

      sceneRef.current = {
        animationId: null,
        geometry,
        material,
        renderer,
        resizeObserver,
      };
      animate();
    }

    init();

    return () => {
      disposed = true;

      if (sceneRef.current.animationId) {
        window.cancelAnimationFrame(sceneRef.current.animationId);
      }

      sceneRef.current.resizeObserver?.disconnect();
      sceneRef.current.geometry?.dispose();
      sceneRef.current.material?.dispose();
      sceneRef.current.renderer?.dispose();
      containerRef.current?.replaceChildren();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={cn(
        "absolute inset-0 h-full w-full trueshort-shader-canvas",
        className
      )}
    />
  );
}
