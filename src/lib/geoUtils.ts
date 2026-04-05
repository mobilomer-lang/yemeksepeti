export interface Point {
  lat: number;
  lng: number;
}

export function isPointInPolygon(point: Point, polygon: Point[]): boolean {
  let isInside = false;
  let minX = polygon[0].lat, maxX = polygon[0].lat;
  let minY = polygon[0].lng, maxY = polygon[0].lng;
  for (let n = 1; n < polygon.length; n++) {
    let q = polygon[n];
    minX = Math.min(q.lat, minX);
    maxX = Math.max(q.lat, maxX);
    minY = Math.min(q.lng, minY);
    maxY = Math.max(q.lng, maxY);
  }

  if (point.lat < minX || point.lat > maxX || point.lng < minY || point.lng > maxY) {
    return false;
  }

  let i = 0, j = polygon.length - 1;
  for (; i < polygon.length; j = i++) {
    if (
      (polygon[i].lng > point.lng) !== (polygon[j].lng > point.lng) &&
      point.lat < (polygon[j].lat - polygon[i].lat) * (point.lng - polygon[i].lng) / (polygon[j].lng - polygon[i].lng) + polygon[i].lat
    ) {
      isInside = !isInside;
    }
  }

  return isInside;
}

export function isPointInCircle(point: Point, center: Point, radiusMeters: number): boolean {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = point.lat * Math.PI / 180;
  const φ2 = center.lat * Math.PI / 180;
  const Δφ = (center.lat - point.lat) * Math.PI / 180;
  const Δλ = (center.lng - point.lng) * Math.PI / 180;

  const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  const distance = R * c;
  return distance <= radiusMeters;
}

export function calculatePolygonArea(polygon: Point[]): number {
  let area = 0;
  for (let i = 0; i < polygon.length; i++) {
    let j = (i + 1) % polygon.length;
    area += polygon[i].lat * polygon[j].lng;
    area -= polygon[j].lat * polygon[i].lng;
  }
  return Math.abs(area) / 2;
}
