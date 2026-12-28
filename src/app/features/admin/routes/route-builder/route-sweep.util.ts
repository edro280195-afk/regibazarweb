export interface RouteSweepPoint {
    latitude?: number;
    longitude?: number;
}

export interface GeographicPoint {
    lat: number;
    lng: number;
}

export interface RouteSweepResult<T> {
    orderedStops: T[];
    repeatedLocalities: string[];
    distanceBeforeMeters: number;
    distanceAfterMeters: number;
}

interface LocalityGroup<T> {
    firstIndex: number;
    stops: T[];
}

/** Detecta colonias conocidas que vuelven a aparecer después de otro bloque de paradas. */
export function getRepeatedLocalities<T>(
    stops: T[],
    getLocalityKey: (stop: T) => string | null
): string[] {
    const runCounts = new Map<string, { label: string; count: number }>();
    let previousKey: string | null = null;

    for (const stop of stops) {
        const localityLabel = getLocalityKey(stop)?.trim();
        const localityKey = normalizeLocalityKey(localityLabel ?? null);
        if (!localityKey) {
            previousKey = null;
            continue;
        }

        if (localityKey !== previousKey) {
            const current = runCounts.get(localityKey);
            runCounts.set(localityKey, {
                label: current?.label ?? localityLabel ?? localityKey,
                count: (current?.count ?? 0) + 1
            });
        }
        previousKey = localityKey;
    }

    return [...runCounts.entries()]
        .filter(([, run]) => run.count > 1)
        .map(([, run]) => run.label);
}

/** Agrupa colonias conocidas y ordena cada bloque por cercanía desde la parada anterior. */
export function sweepRouteByLocality<T extends RouteSweepPoint>(
    stops: T[],
    startPoint: GeographicPoint,
    getLocalityKey: (stop: T) => string | null
): RouteSweepResult<T> | null {
    if (stops.length < 2 || !isValidPoint(startPoint)
        || stops.some(stop => !isValidPointFromStop(stop))) {
        return null;
    }

    const repeatedLocalities = getRepeatedLocalities(stops, getLocalityKey);
    if (repeatedLocalities.length === 0) return null;

    const groupsByKey = new Map<string, LocalityGroup<T>>();
    stops.forEach((stop, index) => {
        const localityKey = normalizeLocalityKey(getLocalityKey(stop));
        // Las ubicaciones sin colonia confiable se conservan como paradas individuales.
        const groupKey = localityKey ?? `__stop_${index}`;
        const group = groupsByKey.get(groupKey);
        if (group) {
            group.stops.push(stop);
        } else {
            groupsByKey.set(groupKey, { firstIndex: index, stops: [stop] });
        }
    });

    const remainingGroups = [...groupsByKey.values()];
    const orderedStops: T[] = [];
    let currentPoint = startPoint;

    while (remainingGroups.length > 0) {
        let bestGroupIndex = 0;
        let bestGroupOrder = orderStopsByNearestNeighbor(remainingGroups[0].stops, currentPoint);
        let bestDistance = distanceMeters(currentPoint, pointFromStop(bestGroupOrder[0]));

        for (let index = 1; index < remainingGroups.length; index++) {
            const candidateGroup = remainingGroups[index];
            const candidateOrder = orderStopsByNearestNeighbor(candidateGroup.stops, currentPoint);
            const candidateDistance = distanceMeters(currentPoint, pointFromStop(candidateOrder[0]));
            const distanceIsBetter = candidateDistance < bestDistance - 0.5;
            const distanceIsTied = Math.abs(candidateDistance - bestDistance) <= 0.5;

            if (distanceIsBetter || (distanceIsTied
                && candidateGroup.firstIndex < remainingGroups[bestGroupIndex].firstIndex)) {
                bestGroupIndex = index;
                bestGroupOrder = candidateOrder;
                bestDistance = candidateDistance;
            }
        }

        orderedStops.push(...bestGroupOrder);
        currentPoint = pointFromStop(bestGroupOrder[bestGroupOrder.length - 1]);
        remainingGroups.splice(bestGroupIndex, 1);
    }

    return {
        orderedStops,
        repeatedLocalities,
        distanceBeforeMeters: calculateRouteDistance(stops, startPoint),
        distanceAfterMeters: calculateRouteDistance(orderedStops, startPoint)
    };
}

export function calculateRouteDistance<T extends RouteSweepPoint>(
    stops: T[],
    startPoint: GeographicPoint
): number {
    let totalMeters = 0;
    let currentPoint = startPoint;

    for (const stop of stops) {
        const nextPoint = pointFromStop(stop);
        totalMeters += distanceMeters(currentPoint, nextPoint);
        currentPoint = nextPoint;
    }

    return totalMeters;
}

function orderStopsByNearestNeighbor<T extends RouteSweepPoint>(
    stops: T[],
    startPoint: GeographicPoint
): T[] {
    const remaining = [...stops];
    const ordered: T[] = [];
    let currentPoint = startPoint;

    while (remaining.length > 0) {
        let nearestIndex = 0;
        let nearestDistance = distanceMeters(currentPoint, pointFromStop(remaining[0]));

        for (let index = 1; index < remaining.length; index++) {
            const candidateDistance = distanceMeters(currentPoint, pointFromStop(remaining[index]));
            if (candidateDistance < nearestDistance) {
                nearestIndex = index;
                nearestDistance = candidateDistance;
            }
        }

        const [nearestStop] = remaining.splice(nearestIndex, 1);
        ordered.push(nearestStop);
        currentPoint = pointFromStop(nearestStop);
    }

    return ordered;
}

function pointFromStop(stop: RouteSweepPoint): GeographicPoint {
    return { lat: stop.latitude!, lng: stop.longitude! };
}

function isValidPointFromStop(stop: RouteSweepPoint): boolean {
    return stop.latitude != null && stop.longitude != null
        && Number.isFinite(stop.latitude) && Number.isFinite(stop.longitude);
}

function isValidPoint(point: GeographicPoint): boolean {
    return Number.isFinite(point.lat) && Number.isFinite(point.lng);
}

function normalizeLocalityKey(localityKey: string | null): string | null {
    const normalized = localityKey?.trim().toLocaleLowerCase('es-MX');
    return normalized || null;
}

function distanceMeters(first: GeographicPoint, second: GeographicPoint): number {
    const earthRadiusMeters = 6_371_000;
    const toRadians = Math.PI / 180;
    const latitudeDifference = (second.lat - first.lat) * toRadians;
    const longitudeDifference = (second.lng - first.lng) * toRadians;
    const firstLatitude = first.lat * toRadians;
    const secondLatitude = second.lat * toRadians;
    const haversine = Math.sin(latitudeDifference / 2) ** 2
        + Math.cos(firstLatitude) * Math.cos(secondLatitude)
        * Math.sin(longitudeDifference / 2) ** 2;

    return earthRadiusMeters * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}
