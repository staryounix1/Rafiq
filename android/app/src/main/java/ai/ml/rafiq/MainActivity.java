package ai.ml.rafiq;

import android.view.KeyEvent;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private long launchedAt = 0L;

    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(VolumeKeyPlugin.class);
        super.onCreate(savedInstanceState);
        launchedAt = System.currentTimeMillis();
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        // Only the launch window counts, and the key keeps its normal volume behaviour.
        if (event.getKeyCode() == KeyEvent.KEYCODE_VOLUME_UP
                && event.getAction() == KeyEvent.ACTION_DOWN
                && launchedAt > 0L
                && System.currentTimeMillis() - launchedAt <= VolumeKeyPlugin.LAUNCH_WINDOW_MS) {
            VolumeKeyPlugin.notifyPress();
        }
        return super.dispatchKeyEvent(event);
    }
}
