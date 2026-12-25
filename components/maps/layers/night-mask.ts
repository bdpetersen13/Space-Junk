const radians = Math.PI / 180;
const twilightLimit = Math.sin(6 * radians);

export function maskNightTile(
  image: Pick<ImageData, "data" | "width" | "height">,
  tile: { x: number; y: number; z: number },
  sun: [longitude: number, latitude: number],
) {
  const { x, y, z } = tile;
  const { data, width, height } = image;
  const worldSize = 2 ** z;
  const [sunLongitude, sunLatitude] = sun.map((degrees) => degrees * radians);
  const sinSun = Math.sin(sunLatitude);
  const cosSun = Math.cos(sunLatitude);
  const columns = Array.from({ length: width }, (_, column) => {
    const longitude = ((x + (column + 0.5) / width) / worldSize * 2 - 1) * Math.PI;
    return Math.cos(longitude - sunLongitude);
  });
  for (let row = 0; row < height; row++) {
    // Invert the Web Mercator Y coordinate at each pixel center.
    const mercatorY = (1 - (y + (row + 0.5) / height) / worldSize * 2) * Math.PI;
    const latitude = Math.atan(Math.sinh(mercatorY));
    const sinLatitude = Math.sin(latitude) * sinSun;
    const cosLatitude = Math.cos(latitude) * cosSun;
    for (let column = 0; column < width; column++) {
      const altitude = sinLatitude + cosLatitude * columns[column];
      const twilight = Math.min(1, Math.max(0, -altitude / twilightLimit));
      const alphaIndex = (row * width + column) * 4 + 3;
      data[alphaIndex] *= twilight * twilight * (3 - 2 * twilight);
    }
  }
}
