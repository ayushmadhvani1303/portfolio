import * as THREE from 'three';

// Web versions of the Blender materials, matched by the material names in Ayush's .blend files.
const gold = (rough = 0.22) => new THREE.MeshPhysicalMaterial({ color: 0xc9a062, metalness: 1, roughness: rough, envMapIntensity: 0.9 });

export function webMaterial(name: string): THREE.Material {
  const n = name.toLowerCase();
  if (n.includes('glass')) return new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.02, transmission: 1, thickness: 0.35, ior: 1.5, attenuationColor: new THREE.Color(0x5a4030), attenuationDistance: 0.9, specularIntensity: 1, clearcoat: 1, envMapIntensity: 1.4 });
  if (n.includes('liquid')) return new THREE.MeshPhysicalMaterial({ color: 0x6a3410, roughness: 0.12, metalness: 0, clearcoat: 1, emissive: new THREE.Color(0x2a1004), envMapIntensity: 1.2 });
  if (n.includes('diamond')) return new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0, transmission: 1, thickness: 1.5, ior: 2.42, dispersion: 4, specularIntensity: 1, envMapIntensity: 2.2 });
  if (n.includes('satin')) return gold(0.42);
  if (n.includes('gold')) return gold(n.includes('label') ? 0.3 : 0.18);
  if (n.includes('obsidian') || n.includes('o_core') || n.includes('foam')) return new THREE.MeshPhysicalMaterial({ color: 0x08080a, roughness: 0.4, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.15, envMapIntensity: 0.3 });
  if (n.includes('stone')) return new THREE.MeshStandardMaterial({ color: 0x141312, roughness: 0.55, metalness: 0 });
  if (n.includes('knit') || n.includes('lining') || n.includes('tab')) return new THREE.MeshPhysicalMaterial({ color: 0x121212, roughness: 0.85, sheen: 1, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x3a3530) });
  if (n.includes('amber')) return new THREE.MeshPhysicalMaterial({ color: 0xc47a2a, roughness: 0.15, transmission: 0.5, thickness: 0.5 });
  if (n.includes('outsole') || n.includes('lattice') || n.includes('insole') || n.includes('thread')) return new THREE.MeshStandardMaterial({ color: 0xb9b3a8, roughness: 0.7 });
  return new THREE.MeshStandardMaterial({ color: 0x777777, roughness: 0.6 });
}

export const clayMaterial = () => new THREE.MeshStandardMaterial({ color: 0x9c968d, roughness: 0.75, metalness: 0 });
// Additive and faint, so dense areas of the mesh glow like an X-ray and sparse areas read as clean lines.
export const wireMaterial = (opacity = 0.55) => new THREE.MeshBasicMaterial({ color: opacity < 0.5 ? 0xb08a4e : 0xd9b26f, wireframe: true, transparent: true, opacity, blending: opacity < 0.5 ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: opacity >= 0.5 });
