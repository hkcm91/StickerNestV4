## Procedural Snare Drum Script

The file `mcp-servers/blender-vr-export/snare_drum_generator.py` contains a standalone Blender Python script that builds a complete snare drum (shell, heads, hoops, lugs, tension rods, and snare wires) inside a dedicated `ProceduralSnare` collection.

### Running in Blender
1. Open Blender 4.x and start a clean General scene.
2. Switch to the **Scripting** workspace and click **Open** to load `snare_drum_generator.py`.
3. Press **Run Script**. The script clears the `ProceduralSnare` collection if it already exists, then rebuilds the drum.
4. In the Outliner you should now see the `ProceduralSnare` collection containing all generated parts, ready for manipulation or export.

You can re-run the script at any time; it will rebuild the drum with fresh geometry each time, making it easy to test variations or export clean meshes.
