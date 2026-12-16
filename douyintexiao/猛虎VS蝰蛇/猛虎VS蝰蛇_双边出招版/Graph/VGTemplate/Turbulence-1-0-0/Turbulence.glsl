mat4 fieldTransform = GetTransformMatrix(Orientation.xyz, Scale.xyz, Position.xyz); 
mat4 invFieldTransform = GetTransformInvMatrix(Orientation.xyz, Scale.xyz, Position.xyz); 
vec3 vectorFieldCoord = (invFieldTransform * vec4(position, 1.0)).xyz; 
vec3 value = TurbulanceAux(vectorFieldCoord + 0.5, Frequency, 
int(Octaves), Roughness, Lacunarity); 
value = (fieldTransform * vec4(value,0.0)).xyz * Intensity; 
velocity += (value - velocity) * min(1.0, Drag * deltaTime / mass);