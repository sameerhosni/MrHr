const { withProjectBuildGradle } = require('@expo/config-plugins');

const CAMERA_MAVEN_REPOSITORY = `        maven {
            // expo-camera bundles a custom com.google.android:cameraview artifact.
            url "$rootDir/../node_modules/expo-camera/android/maven"
        }`;

module.exports = function withExpoCameraMaven(config) {
  return withProjectBuildGradle(config, (config) => {
    const buildGradle = config.modResults.contents;

    if (buildGradle.includes('expo-camera/android/maven')) {
      return config;
    }

    config.modResults.contents = buildGradle.replace(
      "        maven { url 'https://www.jitpack.io' }",
      `        maven { url 'https://www.jitpack.io' }\n${CAMERA_MAVEN_REPOSITORY}`
    );

    return config;
  });
};
