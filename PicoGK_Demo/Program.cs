using PicoGK;
using System.Numerics;

namespace PicoGK_Demo
{
    class Program
    {
        static void Main(string[] args)
        {
            // Start PicoGK with 0.5mm voxel resolution
            // The viewer window will open automatically
            Library.Go(0.5f, MyTask, bEndAppWithTask: false);
        }

        static void MyTask()
        {
            try
            {
                Library.Log("=== PicoGK Demo Starting ===\n");

                // --- Create a sphere ---
                Library.Log("Creating a sphere...");
                Voxels voxSphere = Voxels.voxSphere(
                    new Vector3(0, 0, 0),   // center at origin
                    15f);                     // 15mm radius

                // --- Create a cube ---
                Library.Log("Creating a cube...");
                Mesh mshCube = Utils.mshCreateCube(
                    new BBox3(
                        new Vector3(-10, -10, -10),
                        new Vector3(10, 10, 10)));
                Voxels voxCube = new Voxels(mshCube);

                // --- Boolean subtract: sphere minus cube ---
                Library.Log("Performing boolean subtraction (sphere - cube)...");
                Voxels voxResult = voxSphere - voxCube;

                // --- Smooth the result ---
                Library.Log("Smoothing the result...");
                voxResult.Fillet(1.0f);

                // --- Add to viewer ---
                Library.Log("Adding result to viewer...");
                Viewer oViewer = Library.oViewer();

                // Set a nice material (gold-ish)
                oViewer.SetGroupMaterial(
                    0,                              // group ID
                    new ColorFloat("FFD700"),        // gold color
                    0.8f,                            // metallic
                    0.3f);                           // roughness

                oViewer.Add(voxResult);

                Library.Log("\n=== Demo complete! ===");
                Library.Log("Use your mouse to orbit the view.");
                Library.Log("Scroll to zoom. Arrow keys to snap angles.");
                Library.Log("Close the window to exit.\n");
            }
            catch (Exception e)
            {
                Library.Log($"Error: {e.Message}");
            }
        }
    }
}
