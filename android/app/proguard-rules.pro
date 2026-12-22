# Dragon Drift ProGuard / R8 Rules for Capacitor Release Builds

# Preserve Capacitor plugin annotations and JS bridge interfaces
-keepattributes *Annotation*,Signature,SourceFile,LineNumberTable
-keep class com.getcapacitor.** { *; }
-keep class com.dragondrift.game.** { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class * extends com.getcapacitor.Plugin {
    @com.getcapacitor.PluginMethod <methods>;
}

# Preserve WebView JavaScript interop
-dontwarn android.webkit.**
-dontwarn com.getcapacitor.**
