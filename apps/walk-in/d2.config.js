/** @type {import('@dhis2/cli-app-scripts').D2Config} */
const config = {
    type: 'app',
    name: 'walk-in',
    title: 'Walk-in Clinic',
    description:
        'A clinic app for people who walk in: find the person, build the visit from the forms it needs, and read what was done before.',

    entryPoints: {
        app: './src/AppWrapper.tsx',
    },

    viteConfigExtensions: './vite.config.mts',
}

module.exports = config
