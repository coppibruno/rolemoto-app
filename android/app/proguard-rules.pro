# O R8 já aplica as consumer rules do Capacitor: plugins e @PluginMethod
# ficam acessíveis por reflexão. Não acrescentar -keep amplo
# (com.getcapacitor.**, com.google.**): isso derruba a ofuscação que o Play mede.

# Stack trace ainda mostra a linha. O arquivo vira "SourceFile";
# o mapping.txt (outputs/mapping/release) desofusca no Play Console.
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# capacitor-firebase-authentication referencia o SDK do Facebook (compileOnly, nao usamos login Facebook).
# Sem isso o R8 falha com "Missing class com.facebook.CallbackManager$Factory".
-dontwarn com.facebook.**

# O Bridge lê @CapacitorPlugin/@Permission por reflexão (getAnnotation). Sem manter
# as interfaces de anotação, o R8 (modo completo) assume que getPluginAnnotation()
# é sempre null e apaga o ramo de permissões de Bridge.getPermissionStates: todo
# getPermissionState() volta null e o checkPermissions do Capgo derruba o app
# ao iniciar a gravação (NPE em permissionStateValue). São poucas classes pequenas.
-keepattributes RuntimeVisibleAnnotations,AnnotationDefault
-keep @interface com.getcapacitor.annotation.** { *; }
-keep @interface com.getcapacitor.NativePlugin { *; }
