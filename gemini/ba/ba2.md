Được chứ! Nhân vật làm vườn phong cách voxel/blocky trong ảnh có cấu trúc hình khối rõ ràng (mũ rơm có viền xanh, đầu vuông ria mép, áo sơ mi kem, tạp dề xanh có túi cắm xẻng và gói hạt giống, găng tay, quần nâu và bốt) nên dựng bằng Three.js khá đẹp và sát với các góc nhìn FRONT, THREE-QUARTER, SIDE, BACK.

Dưới đây là một file HTML hoàn chỉnh chạy trực tiếp trên trình duyệt (dùng Three.js qua ES module CDN, có OrbitControls, ánh sáng + bóng đổ mềm, animation thở/đung đưa nhẹ và nút bật/tắt xoay). Lưu thành gardener-3d.html rồi mở bằng trình duyệt là chạy ngay:

```
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Voxel Gardener - Three.js</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: linear-gradient(180deg, #dce8f2 0%, #f4f7fb 65%, #e8e3d8 100%);
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    #app {
      position: relative;
      width: 100%;
      height: 100%;
    }
    .hud {
      position: fixed;
      top: 16px;
      left: 16px;
      z-index: 10;
      background: rgba(255, 255, 255, 0.82);
      backdrop-filter: blur(10px);
      border: 1px solid rgba(30, 41, 59, 0.12);
      border-radius: 12px;
      padding: 12px 16px;
      color: #1e293b;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08);
      max-width: 300px;
    }
    .hud h1 {
      font-size: 15px;
      font-weight: 700;
      margin-bottom: 4px;
    }
    .hud p {
      font-size: 12px;
      color: #475569;
      line-height: 1.45;
      margin-bottom: 10px;
    }
    .controls {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    button {
      border: 1px solid rgba(30, 41, 59, 0.15);
      background: #ffffff;
      color: #0f172a;
      font-size: 12px;
      font-weight: 600;
      padding: 6px 10px;
      border-radius: 8px;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    button:hover {
      background: #f1f5f9;
    }
    button.active {
      background: #4f7942;
      color: #ffffff;
      border-color: #4f7942;
    }
  </style>
  <script type="importmap">
    {
      "imports": {
        "three": "https://unpkg.com/three@0.170.0/build/three.module.js",
        "three/addons/": "https://unpkg.com/three@0.170.0/examples/jsm/"
      }
    }
  </script>
</head>
<body>
  <div id="app">
    <div class="hud">
      <h1>Nhân Vật Làm Vườn 3D</h1>
      <p>Kéo chuột trái để xoay, cuộn để zoom, chuột phải để di chuyển.</p>
      <div class="controls">
        <button id="btn-rotate" class="active">Tự xoay: Bật</button>
        <button id="btn-anim" class="active">Chuyển động: Bật</button>
        <button id="btn-reset">Góc nhìn đầu</button>
      </div>
    </div>
  </div>

  <script type="module">
    import * as THREE from 'three';
    import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

    const container = document.getElementById('app');
    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / container.clientHeight,
      0.1,
      100
    );
    const defaultCamPos = new THREE.Vector3(3.4, 2.5, 4.6);
    camera.position.copy(defaultCamPos);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 1.35, 0);
    controls.minDistance = 2.2;
    controls.maxDistance = 12;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 1.4;

    // Ánh sáng
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xb8ad99, 1.15);
    hemiLight.position.set(0, 10, 0);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfff8e7, 1.6);
    dirLight.position.set(4.5, 7.5, 5);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.near = 1;
    dirLight.shadow.camera.far = 22;
    const d = 3.5;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.55);
    rimLight.position.set(-4, 4, -4);
    scene.add(rimLight);

    // Mặt sàn & bục nhỏ nhẹ
    const groundGeo = new THREE.CircleGeometry(14, 64);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xe6e0d4,
      roughness: 0.92,
      metalness: 0.02
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const pedestalGeo = new THREE.CylinderGeometry(1.15, 1.25, 0.08, 48);
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: 0xd4cbb8,
      roughness: 0.85
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = 0.04;
    pedestal.receiveShadow = true;
    scene.add(pedestal);

    // Bảng màu chuẩn theo nhân vật trong ảnh
    const palette = {
      skin: 0xf4c7a1,
      skinShadow: 0xdca57c,
      blush: 0xf29b88,
      hair: 0x6f4527,
      hairDark: 0x54321a,
      mustache: 0x6b3e22,
      eyeWhite: 0xffffff,
      eyePupil: 0x2c1a11,
      shirt: 0xe6d7b3,
      shirtFold: 0xcbb88e,
      apron: 0x5f8548,
      apronDark: 0x486735,
      apronLight: 0x769e5c,
      pants: 0x9b764e,
      pantsDark: 0x7b5b39,
      boot: 0x8b5e34,
      bootSole: 0x5a3b20,
      glove: 0xd9cbb0,
      gloveShadow: 0xb9aa8d,
      straw: 0xdcb46b,
      strawLight: 0xebd094,
      strawDark: 0xc2954b,
      metal: 0x9aa5b1,
      seedPacket: 0xe7d39f
    };

    const mats = {};
    for (const [key, hex] of Object.entries(palette)) {
      mats[key] = new THREE.MeshStandardMaterial({
        color: hex,
        roughness: key === 'metal' ? 0.35 : 0.78,
        metalness: key === 'metal' ? 0.65 : 0.02
      });
    }

    function makeBox(w, h, d, mat, x = 0, y = 0, z = 0, parent = null) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (parent) parent.add(mesh);
      return mesh;
    }

    // Hệ thống voxel helper để tạo các chi tiết bậc thang/mũ rơm/mặt cho giống ảnh
    function createVoxelGrid(unit, materialMap, entries, parent) {
      const group = new THREE.Group();
      for (const [gx, gy, gz, matKey] of entries) {
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(unit, unit, unit),
          mats[matKey] || materialMap
        );
        mesh.position.set(gx * unit, gy * unit, gz * unit);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
      }
      if (parent) parent.add(group);
      return group;
    }

    // Nhân vật gốc
    const character = new THREE.Group();
    character.position.y = 0.08;
    scene.add(character);

    // --- CHÂN TRÁI & CHÂN PHẢI + BỐT ---
    function createLeg(side) {
      // side: -1 (phải theo góc nhìn người xem / trái nhân vật), +1 (trái theo góc nhìn người xem / phải nhân vật)
      const legGroup = new THREE.Group();
      legGroup.position.set(side * 0.21, 0.72, 0);

      // Quần
      makeBox(0.32, 0.50, 0.34, mats.pants, 0, -0.25, 0, legGroup);
      // Viền gập quần nhẹ
      makeBox(0.335, 0.06, 0.355, mats.pantsDark, 0, -0.46, 0, legGroup);

      // Bốt
      makeBox(0.34, 0.22, 0.36, mats.boot, 0, -0.58, 0, legGroup);
      // Phần mũi bốt nhô ra phía trước (+Z)
      makeBox(0.34, 0.16, 0.12, mats.boot, 0, -0.61, 0.22, legGroup);
      // Đế bốt
      makeBox(0.36, 0.06, 0.50, mats.bootSole, 0, -0.69, 0.06, legGroup);
      // Đường chỉ / gờ bốt
      makeBox(0.355, 0.03, 0.375, mats.bootSole, 0, -0.52, 0, legGroup);

      return legGroup;
    }

    const leftLeg = createLeg(-1);
    const rightLeg = createLeg(1);
    character.add(leftLeg, rightLeg);

    // --- THÂN, ÁO SƠ MI & TẠP DỀ ---
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 1.06, 0);
    character.add(torsoGroup);

    // Thân áo sơ mi kem
    makeBox(0.76, 0.68, 0.44, mats.shirt, 0, 0, 0, torsoGroup);
    // Cổ áo chữ V nhẹ phía trước
    makeBox(0.14, 0.12, 0.04, mats.skin, -0.06, 0.28, 0.21, torsoGroup);
    makeBox(0.14, 0.12, 0.04, mats.skin, 0.06, 0.28, 0.21, torsoGroup);
    makeBox(0.12, 0.04, 0.05, mats.shirtFold, -0.11, 0.29, 0.215, torsoGroup);
    makeBox(0.12, 0.04, 0.05, mats.shirtFold, 0.11, 0.29, 0.215, torsoGroup);

    // Tạp dề xanh phía trước
    makeBox(0.64, 0.52, 0.06, mats.apron, 0, -0.08, 0.23, torsoGroup);
    // Viền dưới tạp dề hơi dập lượn nhẹ
    makeBox(0.62, 0.04, 0.06, mats.apronDark, 0, -0.35, 0.23, torsoGroup);

    // 2 dây yếm tạp dề phía trước
    makeBox(0.11, 0.36, 0.05, mats.apron, -0.21, 0.16, 0.23, torsoGroup);
    makeBox(0.11, 0.36, 0.05, mats.apron, 0.21, 0.16, 0.23, torsoGroup);
    // Khuy cài trên dây yếm
    makeBox(0.06, 0.06, 0.03, mats.metal, -0.21, 0.26, 0.255, torsoGroup);
    makeBox(0.06, 0.06, 0.03, mats.metal, 0.21, 0.26, 0.255, torsoGroup);

    // Túi trước bên trái (có xẻng nhỏ cắm vào)
    makeBox(0.22, 0.20, 0.04, mats.apronDark, -0.17, -0.14, 0.265, torsoGroup);
    // Xẻng làm vườn mini trong túi trái
    makeBox(0.03, 0.14, 0.025, mats.pantsDark, -0.19, 0.01, 0.265, torsoGroup);
    makeBox(0.08, 0.07, 0.025, mats.metal, -0.19, 0.08, 0.265, torsoGroup);

    // Túi trước bên phải (có gói hạt giống)
    makeBox(0.22, 0.20, 0.04, mats.apronDark, 0.17, -0.14, 0.265, torsoGroup);
    makeBox(0.11, 0.12, 0.025, mats.seedPacket, 0.18, -0.02, 0.265, torsoGroup);
    makeBox(0.07, 0.05, 0.028, mats.apronLight, 0.18, -0.02, 0.268, torsoGroup);

    // Dây yếm / dây đai phía sau (-Z) giống góc nhìn BACK
    makeBox(0.68, 0.10, 0.05, mats.apron, 0, -0.05, -0.23, torsoGroup);
    makeBox(0.11, 0.56, 0.05, mats.apron, -0.22, 0.04, -0.23, torsoGroup);
    makeBox(0.11, 0.56, 0.05, mats.apron, 0.22, 0.04, -0.23, torsoGroup);
    // Túi sau quần
    makeBox(0.22, 0.18, 0.03, mats.pantsDark, -0.18, -0.28, -0.225, torsoGroup);
    makeBox(0.22, 0.18, 0.03, mats.pantsDark, 0.18, -0.28, -0.225, torsoGroup);

    // --- TAY TRÁI & TAY PHẢI + GĂNG TAY ---
    function createArm(side) {
      const armGroup = new THREE.Group();
      armGroup.position.set(side * 0.49, 1.28, 0);

      // Hơi dang nhẹ sang hai bên như ảnh
      armGroup.rotation.z = -side * 0.24;

      // Tay áo ngắn màu kem
      makeBox(0.24, 0.22, 0.26, mats.shirt, side * 0.04, -0.08, 0, armGroup);
      // Cánh tay da
      makeBox(0.20, 0.28, 0.22, mats.skin, side * 0.05, -0.28, 0, armGroup);

      // Găng tay làm vườn
      makeBox(0.24, 0.24, 0.25, mats.glove, side * 0.05, -0.50, 0, armGroup);
      // Ngón cái găng tay hơi nhô ra
      makeBox(0.09, 0.11, 0.12, mats.gloveShadow, side * 0.14, -0.47, 0.07, armGroup);
      // Cổ găng tay gập nhẹ
      makeBox(0.255, 0.05, 0.265, mats.gloveShadow, side * 0.05, -0.40, 0, armGroup);

      return armGroup;
    }

    const leftArm = createArm(-1);
    const rightArm = createArm(1);
    character.add(leftArm, rightArm);

    // --- ĐẦU & MŨ RƠM ---
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.82, 0);
    character.add(headGroup);

    // Khối đầu vuông đặc trưng
    makeBox(0.76, 0.72, 0.72, mats.skin, 0, 0, 0, headGroup);

    // Tai hai bên
    makeBox(0.08, 0.18, 0.18, mats.skinShadow, -0.41, -0.02, 0, headGroup);
    makeBox(0.08, 0.18, 0.18, mats.skinShadow, 0.41, -0.02, 0, headGroup);

    // Tóc phía sau và hai bên trên tai
    makeBox(0.78, 0.22, 0.24, mats.hair, 0, 0.24, -0.26, headGroup);
    makeBox(0.78, 0.34, 0.14, mats.hair, 0, 0.04, -0.31, headGroup);
    makeBox(0.06, 0.16, 0.14, mats.hair, -0.39, 0.16, -0.24, headGroup);
    makeBox(0.06, 0.16, 0.14, mats.hair, 0.39, 0.16, -0.24, headGroup);

    // Mái tóc phía trước dưới vành mũ
    makeBox(0.74, 0.11, 0.05, mats.hair, 0, 0.26, 0.365, headGroup);

    // Lông mày
    makeBox(0.14, 0.05, 0.04, mats.hairDark, -0.18, 0.14, 0.365, headGroup);
    makeBox(0.14, 0.05, 0.04, mats.hairDark, 0.18, 0.14, 0.365, headGroup);

    // Mắt (lòng trắng + con ngươi)
    makeBox(0.12, 0.14, 0.03, mats.eyeWhite, -0.18, 0.03, 0.365, headGroup);
    makeBox(0.12, 0.14, 0.03, mats.eyeWhite, 0.18, 0.03, 0.365, headGroup);
    makeBox(0.07, 0.10, 0.035, mats.eyePupil, -0.17, 0.02, 0.37, headGroup);
    makeBox(0.07, 0.10, 0.035, mats.eyePupil, 0.17, 0.02, 0.37, headGroup);

    // Má hồng nhẹ
    makeBox(0.11, 0.05, 0.03, mats.blush, -0.28, -0.06, 0.365, headGroup);
    makeBox(0.11, 0.05, 0.03, mats.blush, 0.28, -0.06, 0.365, headGroup);

    // Ria mép rậm & nụ cười nhẹ
    makeBox(0.13, 0.07, 0.06, mats.mustache, -0.06, -0.11, 0.38, headGroup);
    makeBox(0.13, 0.07, 0.06, mats.mustache, 0.06, -0.11, 0.38, headGroup);
    makeBox(0.12, 0.035, 0.03, mats.hairDark, 0, -0.18, 0.365, headGroup);

    // --- MŨ RƠM VOXEL CÓ DẢI XANH ---
    const hatGroup = new THREE.Group();
    hatGroup.position.set(0, 0.36, 0);
    headGroup.add(hatGroup);

    // Vành mũ rộng dạng bậc thang voxel
    const brimEntries = [];
    for (let x = -7; x <= 7; x++) {
      for (let z = -7; z <= 7; z++) {
        // Cắt 4 góc để tạo dáng mũ tròn voxel giống ảnh
        if (Math.abs(x) + Math.abs(z) > 11) continue;
        if (Math.abs(x) === 7 && Math.abs(z) > 3) continue;
        if (Math.abs(z) === 7 && Math.abs(x) > 3) continue;

        let matKey = 'straw';
        if ((x + z) % 2 === 0 && (Math.abs(x) === 6 || Math.abs(z) === 6)) {
          matKey = 'strawDark';
        } else if (x < 0 && z > 0) {
          matKey = 'strawLight';
        }
        brimEntries.push([x, 0, z, matKey]);
      }
    }
    createVoxelGrid(0.115, mats.straw, brimEntries, hatGroup);

    // Dải ruy băng xanh quanh chân chóp mũ
    const bandEntries = [];
    for (let x = -4; x <= 4; x++) {
      for (let z = -4; z <= 4; z++) {
        if (Math.abs(x) === 4 || Math.abs(z) === 4) {
          if (Math.abs(x) === 4 && Math.abs(z) === 4) continue;
          bandEntries.push([x, 1, z, 'apron']);
        }
      }
    }
    createVoxelGrid(0.115, mats.apron, bandEntries, hatGroup);

    // Chóp mũ rơm có vân caro rơm nhẹ
    const crownEntries = [];
    for (let y = 2; y <= 4; y++) {
      const limit = y === 4 ? 2 : 3;
      for (let x = -limit; x <= limit; x++) {
        for (let z = -limit; z <= limit; z++) {
          if (y === 2 && Math.abs(x) === 3 && Math.abs(z) === 3) continue;
          let key = 'straw';
          if ((Math.abs(x * 3 + z * 5 + y) % 5 === 0) && (Math.abs(x) === limit || Math.abs(z) === limit)) {
            key = 'strawDark';
          } else if (x < 0 && y >= 3) {
            key = 'strawLight';
          }
          crownEntries.push([x, y, z, key]);
        }
      }
    }
    createVoxelGrid(0.115, mats.straw, crownEntries, hatGroup);

    // Nút điều khiển UI
    const btnRotate = document.getElementById('btn-rotate');
    const btnAnim = document.getElementById('btn-anim');
    const btnReset = document.getElementById('btn-reset');

    let animEnabled = true;

    btnRotate.addEventListener('click', () => {
      controls.autoRotate = !controls.autoRotate;
      btnRotate.classList.toggle('active', controls.autoRotate);
      btnRotate.textContent = `Tự xoay: ${controls.autoRotate ? 'Bật' : 'Tắt'}`;
    });

    btnAnim.addEventListener('click', () => {
      animEnabled = !animEnabled;
      btnAnim.classList.toggle('active', animEnabled);
      btnAnim.textContent = `Chuyển động: ${animEnabled ? 'Bật' : 'Tắt'}`;
    });

    btnReset.addEventListener('click', () => {
      camera.position.copy(defaultCamPos);
      controls.target.set(0, 1.35, 0);
      controls.update();
    });

    // Resize responsive
    window.addEventListener('resize', () => {
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    });

    // Vòng lặp render
    const clock = new THREE.Clock();

    function animate() {
      requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      if (animEnabled) {
        // Nhịp thở & đung đưa nhẹ sống động
        const breath = Math.sin(t * 2.4);
        character.position.y = 0.08 + Math.abs(breath) * 0.015;
        torsoGroup.position.y = 1.06 + breath * 0.012;
        headGroup.position.y = 1.82 + breath * 0.018;
        headGroup.rotation.y = Math.sin(t * 1.1) * 0.14;
        headGroup.rotation.z = Math.cos(t * 1.5) * 0.025;

        leftArm.rotation.z = -0.24 + Math.sin(t * 2.0) * 0.04;
        rightArm.rotation.z = 0.24 - Math.sin(t * 2.0) * 0.04;
        leftArm.rotation.x = Math.sin(t * 1.6) * 0.05;
        rightArm.rotation.x = -Math.sin(t * 1.6) * 0.05;
      } else {
        character.position.y = 0.08;
        torsoGroup.position.y = 1.06;
        headGroup.position.y = 1.82;
        headGroup.rotation.set(0, 0, 0);
        leftArm.rotation.set(0, 0, -0.24);
        rightArm.rotation.set(0, 0, 0.24);
      }

      controls.update();
      renderer.render(scene, camera);
    }

    animate();
  </script>
</body>
</html>
```

Nếu mày muốn chỉnh thêm gì như làm animation đi bộ/cuốc đất, thêm cây/chậu hoa quanh nhân vật hoặc xuất file .glb để dùng trong game/Blender thì cứ nói tiếp nhé.