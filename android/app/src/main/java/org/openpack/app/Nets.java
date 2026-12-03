package org.openpack.app;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.LinkProperties;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.Build;

import org.openpack.core.PackServer;
import org.openpack.core.PeerSync;

import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.Proxy;
import java.net.Socket;
import java.net.URL;
import java.util.HashSet;
import java.util.Set;

/**
 * Keeps nearby sharing working while a VPN is switched on, which in Myanmar is most of the time.
 *
 * Two things go wrong with a VPN. The phone gains extra addresses that nobody nearby can reach,
 * and connections this app opens to the phone next to it are sent into the VPN tunnel instead.
 * So: Android is asked which interfaces belong to a VPN or to mobile data, and those are never
 * offered as a sharing address; and connections to a nearby phone are tied to the Wi-Fi network
 * itself, which Android lets an app do around a VPN (unless the VPN is set to block everything else).
 */
final class Nets {
    private Nets() {}

    /** Call before sharing, looking for phones, or showing addresses. Cheap. */
    static void refresh(Context c) {
        if (Build.VERSION.SDK_INT < 21) return; // Android 4.4: the interface-name check in PackServer does the work
        try {
            apply21(c.getApplicationContext());
        } catch (Exception e) {
            PeerSync.setNet(null);
        }
    }

    @android.annotation.TargetApi(21)
    private static void apply21(Context c) {
        ConnectivityManager cm = (ConnectivityManager) c.getSystemService(Context.CONNECTIVITY_SERVICE);
        Set<String> notLocal = new HashSet<String>();
        Network wifi = null;
        for (Network n : cm.getAllNetworks()) {
            NetworkCapabilities caps = cm.getNetworkCapabilities(n);
            LinkProperties link = cm.getLinkProperties(n);
            if (caps == null) continue;
            String name = link == null ? null : link.getInterfaceName();
            boolean vpn = caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN);
            boolean local = caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) || caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET);
            if (vpn || !local) {
                if (name != null) notLocal.add(name);
            } else if (wifi == null) {
                wifi = n; // the real Wi-Fi (or cable) network underneath any VPN
            }
        }
        PackServer.setNonLocalInterfaces(notLocal);
        final Network via = wifi;
        if (via == null) {
            // This phone is the hotspot itself, or has no Wi-Fi. Android has no network object to tie to.
            PeerSync.setNet(null);
            return;
        }
        PeerSync.setNet(new PeerSync.Net() {
            @Override public HttpURLConnection open(URL url) throws IOException {
                if (Build.VERSION.SDK_INT >= 23) return (HttpURLConnection) via.openConnection(url, Proxy.NO_PROXY);
                return (HttpURLConnection) via.openConnection(url);
            }
            @Override public Socket socket() throws IOException {
                Socket s = new Socket();
                via.bindSocket(s);
                return s;
            }
        });
    }
}
