// ---- soft light shafts (additive cones) from the floodlights / the shrine hall door: depth like the references (light shafts + haze)
function shaft(root, a, b, r, col, op) {
  const A = V(...a), B = V(...b), d = B.clone().sub(A), len = d.length(), m = new THREE.Mesh(new THREE.CylinderGeometry(.08, r, len, 20, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  m.position.copy(A.clone().add(B).multiplyScalar(.5)); m.quaternion.setFromUnitVectors(V(0, -1, 0), d.normalize()); m.userData.noInk = true; m.userData.outlineParameters = { visible: false, keepAlive: true }; m.renderOrder = 3; root.add(m); return m; }
shaft(PLZ, [-14, 9, 4], [-3, 0, -2], 2.6, '#bfdcff', .075); shaft(PLZ, [14, 9, 4], [3, 0, -2], 2.6, '#bfdcff', .075); shaft(PLZ, [0, 9, 12], [0, 0, 3], 2.2, '#ffd8a0', .06);
shaft(SCR, [-9, 8, 11], [-2, 0, 3], 2.4, '#cfeaff', .08); shaft(SCR, [9, 8, -10], [2, 0, -3], 2.4, '#cfeaff', .08); shaft(SCR, [-1.5, 4.6, -6], [-1.5, 0, -6], 1.6, '#ffcf90', .07);
shaft(SHR, [0, 2.4, -24.6], [0, 0, -14], 3.2, '#ffcf90', .09); shaft(SHR, [-3.4, 1.6, 4], [-3.4, 0, 4], .9, '#ffb35c', .07); shaft(SHR, [3.4, 1.6, 4], [3.4, 0, 4], .9, '#ffb35c', .07);
