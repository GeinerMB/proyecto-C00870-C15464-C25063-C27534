export const planetData = {
  earth: { name: "Tierra", maxHp: 100 },
  mars: { name: "Marte", maxHp: 100 },
  ice: { name: "Hielo", maxHp: 100 },
  gas: { name: "Gaseoso", maxHp: 100 },
  island: { name: "Islas", maxHp: 100 },
};

export function createPlanet(type) {
  const { maxHp } = planetData[type];
  return { kind: "planet", type, hp: maxHp, maxHp, age: 0 };
}
