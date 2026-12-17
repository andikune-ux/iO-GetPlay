plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val releaseStoreFile = System.getenv("IOGETPLAY_STORE_FILE")
val releaseStorePassword = System.getenv("IOGETPLAY_STORE_PASSWORD")
val releaseKeyAlias = System.getenv("IOGETPLAY_KEY_ALIAS")
val releaseKeyPassword = System.getenv("IOGETPLAY_KEY_PASSWORD")

android {
    namespace = "dev.andikune.iogetplay"
    compileSdk = 35
    defaultConfig {
        applicationId = "dev.andikune.iogetplay"
        minSdk = 23
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }
    signingConfigs {
        create("release") {
            if (!releaseStoreFile.isNullOrBlank()) {
                storeFile = file(releaseStoreFile)
                storePassword = releaseStorePassword
                keyAlias = releaseKeyAlias
                keyPassword = releaseKeyPassword
            }
        }
    }
    buildTypes {
        getByName("release") {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("release")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.webkit:webkit:1.12.1")
}
