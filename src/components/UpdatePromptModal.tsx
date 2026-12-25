import React, { useEffect, useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ArrowUpRight, Sparkles, X } from 'lucide-react-native';
import { useMixer } from '../context/MixerContext';
import { useT } from '../i18n';
import { AppText } from './AppText';
import { haptics } from '../utils/haptics';
import {
  checkForAppUpdate,
  skipUpdateVersion,
  type AppUpdateInfo,
} from '../utils/updateChecker';

export function UpdatePromptModal() {
  const { theme, dominantAccent, isHydrated, prefs } = useMixer();
  const { t } = useT();
  const [update, setUpdate] = useState<AppUpdateInfo | null>(null);

  useEffect(() => {
    // Only check after hydration & onboarding so it never interrupts first-time setup
    if (!isHydrated || !prefs.hasOnboarded) return;

    let mounted = true;
    checkForAppUpdate().then((info) => {
      if (mounted && info) {
        setUpdate(info);
      }
    });

    return () => {
      mounted = false;
    };
  }, [isHydrated, prefs.hasOnboarded]);

  if (!update) return null;

  const handleUpdateNow = async () => {
    haptics.medium();
    try {
      await Linking.openURL(update.downloadUrl);
    } catch {
      // Ignore invalid URL errors
    }
  };

  const handleDismiss = () => {
    if (update.forceUpdate) return;
    haptics.tick();
    setUpdate(null);
  };

  const handleSkipVersion = async () => {
    if (update.forceUpdate) return;
    haptics.tick();
    await skipUpdateVersion(update.latestVersion);
    setUpdate(null);
  };

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      onRequestClose={handleDismiss}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handleDismiss}
          disabled={update.forceUpdate}
        />

        <View style={[styles.sheet, { backgroundColor: theme.card }]}>
          <View style={styles.header}>
            <View style={styles.titleCluster}>
              <View style={[styles.iconBox, { backgroundColor: `${dominantAccent}20` }]}>
                <Sparkles size={17} color={dominantAccent} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="h2" color="#ffffff">
                  {t('update.available')}
                </AppText>
                <AppText variant="caption" color="#a1a1aa">
                  v{update.currentVersion} → v{update.latestVersion}
                  {update.releaseDate ? ` · ${update.releaseDate}` : ''}
                </AppText>
              </View>
            </View>

            {!update.forceUpdate && (
              <Pressable
                onPress={handleDismiss}
                style={styles.closeBtn}
                accessibilityLabel={t('common.close')}
              >
                <X size={17} color="#e4e4e7" />
              </Pressable>
            )}
          </View>

          <View style={styles.changelogWrap}>
            <AppText variant="eyebrow" color="#71717a" style={styles.eyebrow}>
              {t('update.whatsNew', { version: update.latestVersion })}
            </AppText>
            <ScrollView
              style={styles.changelogScroll}
              contentContainerStyle={styles.changelogList}
              showsVerticalScrollIndicator={false}
            >
              {update.changelog.map((line, idx) => (
                <View key={`${idx}-${line.slice(0, 12)}`} style={styles.bulletRow}>
                  <View style={[styles.bulletDot, { backgroundColor: dominantAccent }]} />
                  <AppText variant="body" color="#e4e4e7" style={styles.bulletText}>
                    {line}
                  </AppText>
                </View>
              ))}
            </ScrollView>
          </View>

          <View style={styles.actions}>
            <Pressable
              onPress={handleUpdateNow}
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: dominantAccent },
                pressed && { transform: [{ scale: 0.97 }] },
              ]}
            >
              <AppText variant="body" weight="extraBold" color="#0D0D0F">
                {t('update.updateTo', { version: update.latestVersion })}
              </AppText>
              <ArrowUpRight size={17} color="#0D0D0F" strokeWidth={2.5} />
            </Pressable>

            {!update.forceUpdate && (
              <View style={styles.secondaryRow}>
                <Pressable onPress={handleDismiss} style={styles.textBtn}>
                  <AppText variant="caption" weight="bold" color="#a1a1aa">
                    {t('update.later')}
                  </AppText>
                </Pressable>
                <Pressable onPress={handleSkipVersion} style={styles.textBtn}>
                  <AppText variant="caption" weight="semiBold" color="#71717a">
                    {t('update.skip', { version: update.latestVersion })}
                  </AppText>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.74)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    maxWidth: 480,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 22,
    paddingBottom: 28,
    gap: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  changelogWrap: {
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  eyebrow: {
    fontSize: 10,
    letterSpacing: 1.2,
  },
  changelogScroll: {
    maxHeight: 200,
  },
  changelogList: {
    gap: 9,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 7,
  },
  bulletText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 19,
  },
  actions: {
    gap: 10,
  },
  primaryBtn: {
    height: 50,
    borderRadius: 99,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  secondaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
  },
  textBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
});