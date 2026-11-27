function parseDurationSeconds(value) {
    if (typeof value !== 'string' || !/^\d+(?:\.\d+)?s$/.test(value)) {
        throw new Error('Google Routes returned an invalid duration.');
    }
    return Math.round(Number.parseFloat(value));
}

async function computeRideRoute(from, to) {
    const apiKey = process.env.GOOGLE_MAPS_SERVER_API_KEY;
    if (!apiKey) return null;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
        const response = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
            method: 'POST',
            signal: controller.signal,
            headers: {
                'Content-Type': 'application/json',
                'X-Goog-Api-Key': apiKey,
                'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline,routes.legs.startLocation.latLng,routes.legs.endLocation.latLng'
            },
            body: JSON.stringify({
                origin: { address: from },
                destination: { address: to },
                travelMode: 'TWO_WHEELER',
                computeAlternativeRoutes: false,
                languageCode: 'en-IN',
                units: 'METRIC',
                polylineQuality: 'OVERVIEW'
            })
        });

        if (!response.ok) {
            throw new Error(`Google Routes request failed with HTTP ${response.status}.`);
        }

        const data = await response.json();
        const route = data.routes?.[0];
        const leg = route?.legs?.[0];
        const origin = leg?.startLocation?.latLng;
        const destination = leg?.endLocation?.latLng;
        if (!route?.polyline?.encodedPolyline ||
            !Number.isFinite(route.distanceMeters) ||
            !origin || !destination) {
            throw new Error('Google Routes returned incomplete route data.');
        }

        return {
            encodedPolyline: route.polyline.encodedPolyline,
            distanceMeters: route.distanceMeters,
            durationSeconds: parseDurationSeconds(route.duration),
            origin: { latitude: origin.latitude, longitude: origin.longitude },
            destination: { latitude: destination.latitude, longitude: destination.longitude }
        };
    } finally {
        clearTimeout(timeout);
    }
}

module.exports = { computeRideRoute };
