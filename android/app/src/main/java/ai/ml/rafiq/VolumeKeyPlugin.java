package ai.ml.rafiq;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Emits a "volumeUp" event once per press of the hardware volume-up key.
 * The key is not consumed: Android still performs the normal volume change.
 */
@CapacitorPlugin(name = "VolumeKey")
public class VolumeKeyPlugin extends Plugin {

    public static final long LAUNCH_WINDOW_MS = 6000L;

    private static final java.util.List<Long> PRESSES = new java.util.ArrayList<>();

    private static VolumeKeyPlugin instance;

    @Override
    public void load() {
        instance = this;
    }

    @Override
    protected void handleOnDestroy() {
        if (instance == this) {
            instance = null;
        }
        super.handleOnDestroy();
    }

    public static void notifyPress() {
        VolumeKeyPlugin plugin = instance;
        long now = System.currentTimeMillis();
        synchronized (PRESSES) {
            PRESSES.add(now);
            while (!PRESSES.isEmpty() && now - PRESSES.get(0) > LAUNCH_WINDOW_MS) {
                PRESSES.remove(0);
            }
        }
        if (plugin == null) {
            return;
        }
        JSObject payload = new JSObject();
        plugin.notifyListeners("volumeUp", payload);
    }

    @PluginMethod
    public void recentPresses(PluginCall call) {
        long now = System.currentTimeMillis();
        int count;
        synchronized (PRESSES) {
            while (!PRESSES.isEmpty() && now - PRESSES.get(0) > LAUNCH_WINDOW_MS) {
                PRESSES.remove(0);
            }
            count = PRESSES.size();
        }
        JSObject ret = new JSObject();
        ret.put("count", count);
        call.resolve(ret);
    }

    @PluginMethod
    public void ping(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("ok", true);
        call.resolve(ret);
    }
}
