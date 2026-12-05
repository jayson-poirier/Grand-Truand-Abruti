const TILE_TEXTURES = ['water', 'road', 'sidewalk', 'grass'];

export function detailedTileTextureKey(key) {
  if (key === 'building') return 'building_facade_detailed';
  if (key === 'building_roof') return 'building_roof_detailed';
  return TILE_TEXTURES.includes(key) ? `${key}_detailed` : key;
}

export function createDetailedMapTextures(scene) {
  const textures = {
    building: detailedTileTextureKey('building'),
    buildingRoof: detailedTileTextureKey('building_roof'),
  };

  for (const key of TILE_TEXTURES) {
    const detailedKey = detailedTileTextureKey(key);
    textures[key] = detailedKey;
    createTexture(scene, key, detailedKey, (context, width, height) => {
      drawDetails(key, context, width, height, randomGenerator(TILE_TEXTURES.indexOf(key) + 1));
    });
  }

  createTexture(scene, 'building', textures.building, (context, width, height) => {
    drawDetails('building', context, width, height, randomGenerator(5));
    drawWindows(context, width, height);
  });
  createRoofTexture(scene, textures.buildingRoof);
  return textures;
}

function createTexture(scene, sourceKey, textureKey, draw) {
  if (scene.textures.exists(textureKey)) return;
  const source = scene.textures.get(sourceKey).getSourceImage();
  const texture = scene.textures.createCanvas(textureKey, source.width, source.height);
  const context = texture.getContext();
  context.drawImage(source, 0, 0, source.width, source.height);
  draw(context, source.width, source.height);
  texture.refresh();
}

function createRoofTexture(scene, textureKey) {
  if (scene.textures.exists(textureKey)) return;
  const source = scene.textures.get('building').getSourceImage();
  const texture = scene.textures.createCanvas(textureKey, source.width, source.height);
  const context = texture.getContext();
  const { width, height } = source;
  const random = randomGenerator(19);
  context.fillStyle = '#747d7a';
  context.fillRect(0, 0, width, height);
  drawSpeckles(context, width, height, random, 150, 'rgba(25,34,32,0.2)');
  drawSpeckles(context, width, height, random, 90, 'rgba(224,229,219,0.14)');
  context.strokeStyle = 'rgba(35,44,41,0.26)';
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(width * 0.1, height * 0.78);
  context.lineTo(width * 0.9, height * 0.78);
  context.stroke();
  context.strokeStyle = 'rgba(214,221,210,0.18)';
  context.beginPath();
  context.moveTo(width * 0.1, height * 0.8);
  context.lineTo(width * 0.9, height * 0.8);
  context.stroke();
  texture.refresh();
}

function drawDetails(key, context, width, height, random) {
  if (key === 'building') {
    for (let i = 0; i < 36; i += 1) {
      const x = random() * width;
      const y = random() * height;
      context.fillStyle = random() > 0.5 ? 'rgba(255,225,177,0.12)' : 'rgba(75,42,19,0.11)';
      context.fillRect(x, y, 2 + random() * 7, 1 + random() * 3);
    }
    return;
  }

  if (key === 'road') {
    for (let i = 0; i < 130; i += 1) {
      const shade = random() > 0.5 ? '255,255,255' : '0,0,0';
      context.fillStyle = `rgba(${shade},${0.04 + random() * 0.1})`;
      context.fillRect(random() * width, random() * height, 0.5 + random() * 1.4, 0.5 + random() * 1.4);
    }
    for (let i = 0; i < 3; i += 1) {
      const x = random() * width;
      const y = random() * height;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + (random() - 0.5) * 7, y + 3 + random() * 7);
      context.lineTo(x + (random() - 0.5) * 12, y + 8 + random() * 8);
      context.strokeStyle = 'rgba(12,15,16,0.22)';
      context.lineWidth = 0.7;
      context.stroke();
    }
    return;
  }

  if (key === 'sidewalk') {
    context.strokeStyle = 'rgba(32,58,61,0.24)';
    context.lineWidth = 0.8;
    for (let x = width / 4; x < width; x += width / 4) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, height);
      context.stroke();
    }
    context.strokeStyle = 'rgba(238,250,247,0.16)';
    for (let y = height / 2; y < height; y += height / 2) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(width, y);
      context.stroke();
    }
    drawSpeckles(context, width, height, random, 50, 'rgba(24,52,54,0.18)');
    return;
  }

  if (key === 'grass') {
    for (let i = 0; i < 32; i += 1) {
      const x = random() * width;
      const y = random() * height;
      context.strokeStyle = random() > 0.5 ? 'rgba(10,109,66,0.45)' : 'rgba(136,220,112,0.38)';
      context.lineWidth = 0.8;
      context.beginPath();
      context.moveTo(x, y + 3);
      context.lineTo(x + (random() - 0.5) * 3, y);
      context.lineTo(x + (random() - 0.5) * 5, y + 2);
      context.stroke();
      if (i % 9 === 0) {
        context.fillStyle = 'rgba(246,220,132,0.72)';
        context.fillRect(x + 2, y + 1, 1.5, 1.5);
      }
    }
    return;
  }

  if (key === 'water') {
    for (let i = 0; i < 11; i += 1) {
      const x = random() * width;
      const y = random() * height;
      context.beginPath();
      context.moveTo(x, y);
      context.quadraticCurveTo(x + 4, y - 2, x + 8 + random() * 7, y);
      context.strokeStyle = i % 2 ? 'rgba(168,222,239,0.34)' : 'rgba(13,83,147,0.3)';
      context.lineWidth = 0.8 + random();
      context.stroke();
    }
    drawSpeckles(context, width, height, random, 38, 'rgba(205,240,247,0.38)');
  }
}

function drawWindows(context, width, height) {
  const windowWidth = width * 0.2;
  const windowHeight = height * 0.17;
  const columns = [width * 0.18, width * 0.62];
  const rows = [height * 0.1, height * 0.41, height * 0.72];

  for (const y of rows) {
    for (const x of columns) {
      context.fillStyle = 'rgba(28,24,20,0.45)';
      context.fillRect(x - 1, y + 1, windowWidth + 2, windowHeight + 2);
      context.fillStyle = '#49382c';
      context.fillRect(x, y, windowWidth, windowHeight);
      context.fillStyle = '#567b88';
      context.fillRect(x + 2, y + 2, windowWidth - 4, windowHeight - 4);
      context.fillStyle = 'rgba(224,238,230,0.52)';
      context.fillRect(x + 3, y + 3, 1.5, windowHeight - 6);
      context.fillStyle = '#c4aa82';
      context.fillRect(x - 1, y + windowHeight, windowWidth + 2, 1.5);
      context.fillRect(x + windowWidth / 2 - 0.5, y + 1, 1, windowHeight - 2);
    }
  }
}

function drawSpeckles(context, width, height, random, count, color) {
  context.fillStyle = color;
  for (let i = 0; i < count; i += 1) {
    context.fillRect(random() * width, random() * height, 1 + random(), 1 + random());
  }
}

function randomGenerator(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}
