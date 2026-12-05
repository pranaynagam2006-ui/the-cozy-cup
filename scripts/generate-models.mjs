import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import fs from "node:fs/promises";
import path from "node:path";

class NodeFileReader {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buf) => {
      this.result = buf;
      if (this.onload) this.onload({ target: this });
      if (this.onloadend) this.onloadend({ target: this });
    });
  }
}
if (!globalThis.FileReader) {
  globalThis.FileReader = NodeFileReader;
}

function exportGLB(scene, outputPath) {
  return new Promise((resolve, reject) => {
    const exporter = new GLTFExporter();
    exporter.parse(
      scene,
      async (gltf) => {
        try {
          const buffer = Buffer.from(gltf);
          await fs.writeFile(outputPath, buffer);
          console.log(`Generated: ${outputPath} (${(buffer.length / 1024).toFixed(2)} KB)`);
          resolve();
        } catch (e) {
          reject(e);
        }
      },
      (error) => {
        console.error("Export error:", error);
        reject(error);
      },
      { binary: true }
    );
  });
}

// 1. GENERATE CUP MODEL (Hero Latte Cup + Addon Meshes for DrinkCustomizer3D)
async function generateCup() {
  const scene = new THREE.Scene();
  scene.name = "CoffeeCupScene";

  // Materials matching Warm Japandi Cafe
  const ceramicMat = new THREE.MeshStandardMaterial({
    color: 0x1b1512, // Dark walnut / matte charcoal ceramic
    roughness: 0.65,
    metalness: 0.05,
    name: "Ceramic_Mat",
  });

  const brassTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd99b52, // Brushed brass rim
    roughness: 0.35,
    metalness: 0.85,
    name: "BrassRim_Mat",
  });

  const coffeeLiquidMat = new THREE.MeshStandardMaterial({
    color: 0x301e14, // Deep rich espresso
    roughness: 0.2,
    metalness: 0.0,
    name: "CoffeeLiquid_Mat",
  });

  const foamMat = new THREE.MeshStandardMaterial({
    color: 0xf5efe6, // Steamed milk foam / latte art
    roughness: 0.85,
    metalness: 0.0,
    name: "Foam_Mat",
  });

  const caramelDrizzleMat = new THREE.MeshStandardMaterial({
    color: 0xb86c25, // Caramel drizzle
    roughness: 0.3,
    metalness: 0.1,
    name: "CaramelDrizzle_Mat",
  });

  // Root Cup Group
  const cupGroup = new THREE.Group();
  cupGroup.name = "Cup_Root";

  // Saucer
  const saucerGeo = new THREE.CylinderGeometry(0.85, 0.55, 0.06, 32);
  const saucer = new THREE.Mesh(saucerGeo, ceramicMat);
  saucer.name = "Mesh_Saucer";
  saucer.position.y = 0.03;
  saucer.castShadow = true;
  saucer.receiveShadow = true;
  cupGroup.add(saucer);

  // Cup Body (Cylinder tapered from top to bottom)
  const cupBodyGeo = new THREE.CylinderGeometry(0.55, 0.38, 0.85, 32, 1, true);
  const cupBody = new THREE.Mesh(cupBodyGeo, ceramicMat);
  cupBody.name = "Mesh_CupBody";
  cupBody.position.y = 0.48;
  cupBody.castShadow = true;
  cupBody.receiveShadow = true;
  cupGroup.add(cupBody);

  // Cup Inner Wall
  const cupInnerGeo = new THREE.CylinderGeometry(0.52, 0.35, 0.82, 32, 1, true);
  const cupInner = new THREE.Mesh(cupInnerGeo, ceramicMat);
  cupInner.name = "Mesh_CupInner";
  cupInner.position.y = 0.49;
  cupGroup.add(cupInner);

  // Cup Bottom Base
  const cupBaseGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.05, 32);
  const cupBase = new THREE.Mesh(cupBaseGeo, ceramicMat);
  cupBase.name = "Mesh_CupBase";
  cupBase.position.y = 0.08;
  cupGroup.add(cupBase);

  // Brass Rim Ring
  const rimGeo = new THREE.TorusGeometry(0.535, 0.015, 16, 48);
  const rim = new THREE.Mesh(rimGeo, brassTrimMat);
  rim.name = "Mesh_BrassRim";
  rim.position.y = 0.905;
  rim.rotation.x = Math.PI / 2;
  cupGroup.add(rim);

  // Cup Handle
  const handleGeo = new THREE.TorusGeometry(0.24, 0.045, 16, 24, Math.PI * 1.1);
  const handle = new THREE.Mesh(handleGeo, ceramicMat);
  handle.name = "Mesh_Handle";
  handle.position.set(0.55, 0.48, 0);
  handle.rotation.z = -Math.PI / 8;
  handle.castShadow = true;
  cupGroup.add(handle);

  // Coffee Liquid Surface
  const liquidGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.02, 32);
  const liquid = new THREE.Mesh(liquidGeo, coffeeLiquidMat);
  liquid.name = "Mesh_Liquid";
  liquid.position.y = 0.82;
  cupGroup.add(liquid);

  // Steamed Milk Foam / Latte Art Surface
  const foamGeo = new THREE.CylinderGeometry(0.47, 0.47, 0.015, 32);
  const foam = new THREE.Mesh(foamGeo, foamMat);
  foam.name = "Mesh_Foam";
  foam.position.y = 0.83;
  cupGroup.add(foam);

  // Caramel Drizzle Topping (Spiral curve)
  const drizzleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.3, 0.84, -0.2),
    new THREE.Vector3(-0.1, 0.845, 0.1),
    new THREE.Vector3(0.15, 0.845, -0.15),
    new THREE.Vector3(0.28, 0.84, 0.2),
  ]);
  const drizzleGeo = new THREE.TubeGeometry(drizzleCurve, 20, 0.018, 8, false);
  const drizzle = new THREE.Mesh(drizzleGeo, caramelDrizzleMat);
  drizzle.name = "Mesh_CaramelDrizzle";
  cupGroup.add(drizzle);

  scene.add(cupGroup);
  await exportGLB(scene, "raw-assets/cup.glb");
}

// 2. GENERATE RETAIL COFFEE BEAN BAG MODEL
async function generateBeanBag() {
  const scene = new THREE.Scene();
  scene.name = "BeanBagScene";

  const kraftMat = new THREE.MeshStandardMaterial({
    color: 0x241c18, // Dark espresso kraft pouch
    roughness: 0.8,
    metalness: 0.05,
    name: "KraftPouch_Mat",
  });

  const labelMat = new THREE.MeshStandardMaterial({
    color: 0xf5efe6, // Warm cream paper label
    roughness: 0.9,
    metalness: 0.0,
    name: "Label_Mat",
  });

  const valveMat = new THREE.MeshStandardMaterial({
    color: 0xd99b52, // Brass degassing valve
    roughness: 0.4,
    metalness: 0.7,
    name: "Valve_Mat",
  });

  const bagGroup = new THREE.Group();
  bagGroup.name = "BeanBag_Root";

  // Main Pouch Body (Rounded rectangular pillow bag)
  const bodyGeo = new THREE.BoxGeometry(0.7, 1.2, 0.4, 8, 12, 6);
  // Bulge the bag outward like real coffee bean packaging
  const pos = bodyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Expand middle section, taper top and bottom
    const factor = Math.cos((y / 0.6) * (Math.PI / 2.2));
    if (Math.abs(z) > 0.1) {
      pos.setZ(i, z * (1 + factor * 0.45));
    }
  }
  bodyGeo.computeVertexNormals();

  const body = new THREE.Mesh(bodyGeo, kraftMat);
  body.name = "Mesh_PouchBody";
  body.position.y = 0.62;
  body.castShadow = true;
  body.receiveShadow = true;
  bagGroup.add(body);

  // Top Heat Seal (Flat crimped top)
  const sealGeo = new THREE.BoxGeometry(0.72, 0.12, 0.04);
  const seal = new THREE.Mesh(sealGeo, kraftMat);
  seal.name = "Mesh_TopSeal";
  seal.position.y = 1.28;
  bagGroup.add(seal);

  // Front Artisan Label
  const labelGeo = new THREE.PlaneGeometry(0.5, 0.65);
  const label = new THREE.Mesh(labelGeo, labelMat);
  label.name = "Mesh_Label";
  label.position.set(0, 0.62, 0.245);
  bagGroup.add(label);

  // Brass Degassing Aroma Valve
  const valveGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.02, 16);
  const valve = new THREE.Mesh(valveGeo, valveMat);
  valve.name = "Mesh_Valve";
  valve.position.set(0, 1.05, 0.21);
  valve.rotation.x = Math.PI / 2;
  bagGroup.add(valve);

  scene.add(bagGroup);
  await exportGLB(scene, "raw-assets/bean-bag.glb");
}

// 3. GENERATE CROISSANT / PASTRY MODEL
async function generateCroissant() {
  const scene = new THREE.Scene();
  scene.name = "CroissantScene";

  const pastryMat = new THREE.MeshStandardMaterial({
    color: 0xc87d32, // Golden baked pastry
    roughness: 0.6,
    metalness: 0.08,
    name: "PastryCrust_Mat",
  });

  const croissantGroup = new THREE.Group();
  croissantGroup.name = "Croissant_Root";

  // Create curved crescent crescent geometry using Torus and tapered segments
  const mainCrescentGeo = new THREE.TorusGeometry(0.45, 0.18, 16, 32, Math.PI * 0.95);
  const mainCrescent = new THREE.Mesh(mainCrescentGeo, pastryMat);
  mainCrescent.name = "Mesh_CroissantBody";
  mainCrescent.rotation.x = Math.PI / 2;
  mainCrescent.rotation.z = Math.PI * 0.025;
  mainCrescent.position.y = 0.12;
  mainCrescent.castShadow = true;
  croissantGroup.add(mainCrescent);

  // Layered fold rings
  const folds = [
    { scale: 1.05, pos: 0.45, rotZ: 0.45 },
    { scale: 1.1, pos: 0.47, rotZ: 0.9 },
    { scale: 1.12, pos: 0.48, rotZ: 1.4 },
    { scale: 1.08, pos: 0.47, rotZ: 1.9 },
    { scale: 1.02, pos: 0.45, rotZ: 2.35 },
  ];

  folds.forEach((f, idx) => {
    const ringGeo = new THREE.TorusGeometry(0.19 * f.scale, 0.035, 12, 24);
    const ring = new THREE.Mesh(ringGeo, pastryMat);
    ring.name = `Mesh_FlakyFold_${idx + 1}`;
    ring.position.set(
      Math.cos(f.rotZ) * f.pos,
      0.12,
      Math.sin(f.rotZ) * f.pos
    );
    ring.rotation.y = -f.rotZ + Math.PI / 2;
    ring.castShadow = true;
    croissantGroup.add(ring);
  });

  scene.add(croissantGroup);
  await exportGLB(scene, "raw-assets/croissant.glb");
}

async function main() {
  await fs.mkdir("raw-assets", { recursive: true });
  await generateCup();
  await generateBeanBag();
  await generateCroissant();
  console.log("All 3D assets generated successfully in raw-assets/");
}

main().catch(console.error);
