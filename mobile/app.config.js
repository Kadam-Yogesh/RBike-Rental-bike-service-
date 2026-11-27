const appJson = require('./app.json');

module.exports = ({ config }) => {
    const expo = config || appJson.expo;
    const mapsKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
    const plugins = [...(expo.plugins || [])];

    if (mapsKey) {
        plugins.push([
            'react-native-maps',
            {
                androidGoogleMapsApiKey: mapsKey,
                iosGoogleMapsApiKey: mapsKey
            }
        ]);
    }

    return {
        ...expo,
        plugins,
        ios: {
            ...expo.ios,
            infoPlist: {
                ...expo.ios?.infoPlist,
                LSApplicationQueriesSchemes: Array.from(new Set([
                    ...(expo.ios?.infoPlist?.LSApplicationQueriesSchemes || []),
                    'tez',
                    'phonepe',
                    'paytmmp'
                ]))
            }
        }
    };
};
