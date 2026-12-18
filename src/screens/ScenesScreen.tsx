import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  BookmarkPlus,
  Check,
  Crown,
  Lock,
  Pause,
  Pencil,
  Play,
  Search,
  Shuffle,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react-native';
import { TRACKS, type TrackMeta } from '../audio/mixerEngine';
import {
  FONTS,
  renderTrackIcon,
  type Preset,
  type SceneCategory,
} from '../constants/mixerData';
import { useMixer } from '../context/MixerContext';
import { EqualizerBars } from '../components/TactileFader';
import { AppText } from '../components/AppText';
import { haptics } from '../utils/haptics';

type FilterId = 'all' | SceneCategory;

const FILTER_META: { id: FilterId; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'focus', label: 'Focus' },
  { id: 'sleep', label: 'Sleep' },
  { id: 'nature', label: 'Nature' },
  { id: 'lofi', label: 'Lo-Fi' },
  { id: 'asmr', label: 'ASMR' },
  { id: 'custom', label: 'My Mixes' },
];

function getDominantTrack(preset: Preset): TrackMeta {
  let best = TRACKS[0];
  let max = -1;
  for (const t of TRACKS) {
    const v = preset.mix[t.id] ?? 0;
    if (v > max) {
      max = v;
      best = t;
    }
  }
  return best;
}

export function ScenesScreen() {
  const navigation = useNavigation();
  const { width } = useWindowDimensions();
  const {
    isPlaying,
    mix,
    activeTracks,
    allPresets,
    activePreset,
    dominantAccent,
    prefs,
    theme,
    togglePlay,
    applyMix,
    saveCustomPreset,
    renameCustomPreset,
    deleteCustomPreset,
  } = useMixer();

  const [filter, setFilter] = useState<FilterId>('all');
  const [showSave, setShowSave] = useState(false);
  const [newName, setNewName] = useState('');
  const [savedToast, setSavedToast] = useState(false);
  const [unlockBanner, setUnlockBanner] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');

  const unlockBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSupporter = Boolean(prefs.supporterTier);

  // Responsive Bento column calculation (2-col mobile / 3-col desktop)
  const maxContentWidth = 780;
  const innerWidth = Math.min(width, maxContentWidth) - 40;
  const cols = width >= 680 ? 3 : 2;
  const gap = 12;
  const tileWidth = Math.max(140, Math.floor((innerWidth - gap * (cols - 1)) / cols));

  const secondaryAccent = useMemo(() => {
    const sorted = [...activeTracks].sort((a, b) => (mix[b.id] ?? 0) - (mix[a.id] ?? 0));
    return sorted[1]?.accent ?? theme.accent;
  }, [activeTracks, mix, theme.accent]);

  // Breathing dual-tone aura
  const auraAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!isPlaying) {
      auraAnim.stopAnimation();
      Animated.timing(auraAnim, {
        toValue: 0,
        duration: 400,
        useNativeDriver: Platform.OS !== 'web',
      }).start();
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(auraAnim, {
          toValue: 1,
          duration: 3400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(auraAnim, {
          toValue: 0,
          duration: 3400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: Platform.OS !== 'web',
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isPlaying, auraAnim]);

  useEffect(() => {
    return () => {
      if (unlockBannerTimerRef.current) clearTimeout(unlockBannerTimerRef.current);
    };
  }, []);

  const triggerLockedPrompt = () => {
    haptics.tick();
    setUnlockBanner(true);
    if (unlockBannerTimerRef.current) clearTimeout(unlockBannerTimerRef.current);
    unlockBannerTimerRef.current = setTimeout(() => setUnlockBanner(false), 5000);
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<FilterId, number> = {
      all: allPresets.length,
      focus: 0,
      sleep: 0,
      nature: 0,
      lofi: 0,
      asmr: 0,
      custom: 0,
    };
    for (const p of allPresets) {
      counts[p.category] = (counts[p.category] ?? 0) + 1;
    }
    return counts;
  }, [allPresets]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allPresets.filter((p) => {
      if (filter !== 'all' && p.category !== filter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.tag.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [allPresets, filter, query]);

  const handleSave = async () => {
    if (!newName.trim()) return;
    haptics.light();
    await saveCustomPreset(newName);
    setNewName('');
    setShowSave(false);
    setFilter('custom');
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const handleSurpriseScene = () => {
    haptics.light();
    const unlocked = allPresets.filter((p) => !p.supporterOnly || isSupporter);
    const pool = unlocked.filter((p) => p.id !== activePreset?.id);
    const list = pool.length > 0 ? pool : unlocked;
    const pick = list[Math.floor(Math.random() * list.length)];
    if (pick) applyMix(pick.mix);
  };

  const handleCardPress = (preset: Preset) => {
    if (editingId === preset.id) return;
    if (preset.supporterOnly && !isSupporter) {
      triggerLockedPrompt();
      return;
    }
    haptics.light();
    if (activePreset?.id === preset.id) {
      togglePlay();
    } else {
      applyMix(preset.mix);
    }
  };

  const commitRename = async () => {
    if (editingId && editingDraft.trim()) {
      await renameCustomPreset(editingId, editingDraft);
    }
    setEditingId(null);
    setEditingDraft('');
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]} edges={['top']}>
      {/* Dual-tone breathing ambient backdrop */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.auraPrimary,
          {
            backgroundColor: dominantAccent,
            opacity: auraAnim.interpolate({ inputRange: [0, 1], outputRange: [0.12, 0.24] }),
            transform: [
              { scale: auraAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.16] }) },
            ],
          },
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.auraSecondary,
          {
            backgroundColor: secondaryAccent,
            opacity: auraAnim.interpolate({ inputRange: [0, 1], outputRange: [0.06, 0.16] }),
          },
        ]}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Top Header Row */}
        <View style={styles.topRow}>
          <AppText variant="eyebrow" color="#94a3b8" style={styles.eyebrow}>
            SCENE LIBRARY
          </AppText>

          <View style={styles.topActions}>
            {savedToast && (
              <View style={[styles.toastPill, { backgroundColor: `${dominantAccent}22` }]}>
                <Check size={12} color={dominantAccent} />
                <AppText
                  variant="caption"
                  weight="bold"
                  color={dominantAccent}
                  style={styles.microText}
                >
                  Saved
                </AppText>
              </View>
            )}
            <Pressable
              onPress={() => setShowSave((v) => !v)}
              style={[
                styles.actionTrigger,
                {
                  backgroundColor: showSave ? `${dominantAccent}22` : theme.card,
                  borderColor: showSave ? `${dominantAccent}55` : 'rgba(255,255,255,0.08)',
                },
              ]}
            >
              {showSave ? (
                <X size={15} color={dominantAccent} />
              ) : (
                <BookmarkPlus size={15} color={dominantAccent} />
              )}
              <AppText variant="caption" weight="bold" color={dominantAccent}>
                {showSave ? 'Close' : 'Save Current'}
              </AppText>
            </Pressable>
          </View>
        </View>

        {/* Collapsible Save Current Mix Bar */}
        {showSave && (
          <View style={styles.inlineInputRow}>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="Name your current mixer levels..."
              placeholderTextColor="#64748b"
              style={[styles.input, { backgroundColor: theme.card }]}
              returnKeyType="done"
              onSubmitEditing={handleSave}
              autoFocus
            />
            <Pressable
              onPress={handleSave}
              style={[styles.primaryConfirmBtn, { backgroundColor: dominantAccent }]}
            >
              <AppText variant="body" weight="bold" color="#06070b">
                Save
              </AppText>
            </Pressable>
          </View>
        )}

        {/* Live Scene Stage Card */}
        <View
          style={[
            styles.stageCard,
            {
              backgroundColor: theme.card,
              borderColor: isPlaying ? `${dominantAccent}44` : 'rgba(255,255,255,0.08)',
            },
          ]}
        >
          <View style={styles.stageTop}>
            <View style={{ flex: 1, gap: 5 }}>
              <View style={styles.stageBadgeRow}>
                <View
                  style={[
                    styles.statusChip,
                    { backgroundColor: isPlaying ? `${dominantAccent}22` : 'rgba(255,255,255,0.06)' },
                  ]}
                >
                  <View
                    style={[
                      styles.statusDot,
                      { backgroundColor: isPlaying ? dominantAccent : '#64748b' },
                    ]}
                  />
                  <AppText
                    variant="eyebrow"
                    weight="extraBold"
                    color={isPlaying ? dominantAccent : '#94a3b8'}
                    style={styles.statusChipText}
                  >
                    {activePreset ? activePreset.category : 'CUSTOM MIX'}
                  </AppText>
                </View>

                <AppText
                  variant="caption"
                  weight="semiBold"
                  color="#64748b"
                  style={styles.microText}
                >
                  {allPresets.length} scenes saved
                </AppText>
              </View>

              <AppText
                variant="h2"
                weight="extraBold"
                color="#ffffff"
                style={styles.stageTitle}
                numberOfLines={1}
              >
                {activePreset
                  ? activePreset.name
                  : activeTracks.length
                  ? 'Unsaved Atmosphere'
                  : 'Silent Canvas'}
              </AppText>
              <AppText variant="caption" color="#94a3b8" numberOfLines={1}>
                {activeTracks.length > 0
                  ? activeTracks
                      .map((t) => `${t.name} ${Math.round((mix[t.id] ?? 0) * 100)}%`)
                      .join(' · ')
                  : 'Pick a curated scene below to begin'}
              </AppText>
            </View>

            <Pressable
              onPress={togglePlay}
              style={({ pressed }) => [
                styles.stagePlayOrb,
                { backgroundColor: dominantAccent },
                pressed && { transform: [{ scale: 0.93 }] },
              ]}
              accessibilityLabel={isPlaying ? 'Pause scene' : 'Play scene'}
            >
              {isPlaying ? (
                <Pause size={22} color="#06070b" fill="#06070b" />
              ) : (
                <Play size={22} color="#06070b" fill="#06070b" style={{ marginLeft: 2 }} />
              )}
            </Pressable>
          </View>

          {/* Proportional Mix Spectrum Ribbon */}
          <View style={styles.spectrumWrap}>
            {activeTracks.length === 0 ? (
              <View style={styles.spectrumEmpty} />
            ) : (
              activeTracks.map((t) => (
                <View
                  key={t.id}
                  style={[
                    styles.spectrumSegment,
                    {
                      flex: Math.max(0.08, mix[t.id] ?? 0.08),
                      backgroundColor: t.accent,
                      opacity: isPlaying ? 0.95 : 0.45,
                    },
                  ]}
                />
              ))
            )}
          </View>

          {/* Stage Quick Actions */}
          <View style={styles.stageFooter}>
            <View style={styles.stageQuickActions}>
              <Pressable onPress={handleSurpriseScene} style={styles.stageBtn}>
                <Shuffle size={13} color="#e2e8f0" />
                <AppText variant="caption" weight="semiBold" color="#e2e8f0">
                  Surprise Me
                </AppText>
              </Pressable>

              <Pressable
                onPress={() => {
                  setShowSearch((v) => !v);
                  if (showSearch) setQuery('');
                }}
                style={[
                  styles.stageBtn,
                  showSearch && {
                    borderColor: `${dominantAccent}66`,
                    backgroundColor: `${dominantAccent}1a`,
                  },
                ]}
              >
                <Search size={13} color={showSearch ? dominantAccent : '#94a3b8'} />
                <AppText
                  variant="caption"
                  weight="semiBold"
                  color={showSearch ? dominantAccent : '#94a3b8'}
                >
                  Search
                </AppText>
              </Pressable>
            </View>

            <View style={styles.sparkleHint}>
              <Sparkles size={12} color="#64748b" />
              <AppText
                variant="caption"
                weight="semiBold"
                color="#64748b"
                style={styles.microText}
              >
                Tap active to pause
              </AppText>
            </View>
          </View>
        </View>

        {/* Locked ASMR Supporter Prompt Banner */}
        {unlockBanner && !isSupporter && (
          <View style={[styles.unlockBanner, { backgroundColor: theme.card }]}>
            <View style={styles.unlockBannerLeft}>
              <Crown size={15} color="#FACC15" />
              <AppText variant="caption" weight="semiBold" color="#f4f4f5" style={{ flex: 1 }}>
                ASMR Scenes & 22-track ASMR Pack unlock with a Ko-fi Supporter Code.
              </AppText>
            </View>
            <Pressable
              onPress={() => {
                haptics.light();
                setUnlockBanner(false);
                navigation.navigate('Settings' as never);
              }}
              style={styles.unlockCtaBtn}
            >
              <AppText variant="caption" weight="extraBold" color="#0D0D0F" style={{ fontSize: 11 }}>
                Unlock
              </AppText>
            </Pressable>
          </View>
        )}

        {/* Optional Search Input */}
        {showSearch && (
          <View style={styles.inlineInputRow}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Filter by mood, sound, or scene name..."
              placeholderTextColor="#64748b"
              style={[styles.input, { backgroundColor: theme.card }]}
              autoFocus
            />
            {query.length > 0 && (
              <Pressable
                onPress={() => setQuery('')}
                style={[styles.clearSearchBtn, { backgroundColor: theme.card }]}
              >
                <X size={16} color="#94a3b8" />
              </Pressable>
            )}
          </View>
        )}

        {/* Category Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRail}
        >
          {FILTER_META.map((f) => {
            const selected = filter === f.id;
            const count = categoryCounts[f.id] ?? 0;
            const isAsmrTab = f.id === 'asmr';
            return (
              <Pressable
                key={f.id}
                onPress={() => {
                  haptics.tick();
                  setFilter(f.id);
                }}
                style={[
                  styles.filterChip,
                  selected && {
                    backgroundColor: 'rgba(255,255,255,0.12)',
                    borderColor: 'rgba(255,255,255,0.2)',
                  },
                ]}
              >
                {isAsmrTab &&
                  (isSupporter ? (
                    <Crown size={11} color="#FACC15" />
                  ) : (
                    <Lock size={11} color="#FACC15" />
                  ))}
                <AppText
                  variant="caption"
                  weight="bold"
                  color={selected ? '#ffffff' : '#94a3b8'}
                  style={styles.microText}
                >
                  {f.label} ({count})
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Bento Scene Cards Grid */}
        {filtered.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.card }]}>
            <AppText variant="h3" color="#f8fafc">
              {filter === 'custom' && !query ? 'No custom scenes yet' : 'No matching scenes'}
            </AppText>
            <AppText variant="caption" color="#64748b" style={styles.emptySub}>
              {filter === 'custom' && !query
                ? 'Dial in layers on the Mixer tab, then tap Save Current to keep your favorite recipes.'
                : 'Try clearing your search or switching back to All scenes.'}
            </AppText>
            <Pressable
              onPress={() => {
                setFilter('all');
                setQuery('');
              }}
              style={[styles.emptyBtn, { backgroundColor: `${dominantAccent}22` }]}
            >
              <AppText variant="caption" weight="bold" color={dominantAccent}>
                Show All Scenes
              </AppText>
            </Pressable>
          </View>
        ) : (
          <View style={styles.bentoGrid}>
            {filtered.map((preset) => {
              const locked = Boolean(preset.supporterOnly && !isSupporter);
              const selected = !locked && activePreset?.id === preset.id;
              const isEditing = editingId === preset.id;
              const dom = getDominantTrack(preset);
              const layers = TRACKS.filter((t) => (preset.mix[t.id] ?? 0) > 0.05);

              return (
                <Pressable
                  key={preset.id}
                  onPress={() => handleCardPress(preset)}
                  style={({ pressed }) => [
                    styles.sceneTile,
                    {
                      width: tileWidth,
                      backgroundColor: theme.card,
                      borderColor: locked
                        ? 'rgba(250,204,21,0.2)'
                        : selected
                        ? `${dom.accent}88`
                        : 'rgba(255,255,255,0.07)',
                      opacity: locked ? 0.78 : 1,
                    },
                    pressed && !isEditing && { transform: [{ scale: 0.98 }] },
                  ]}
                >
                  {/* Soft vertical accent wash when selected */}
                  <View
                    pointerEvents="none"
                    style={[
                      styles.tileWash,
                      {
                        backgroundColor: selected ? `${dom.accent}1a` : `${dom.accent}09`,
                      },
                    ]}
                  />

                  {/* Top Row: Icon tile + Equalizer / Lock / Custom Controls */}
                  <View style={styles.tileTopRow}>
                    <View
                      style={[
                        styles.tileIconBox,
                        {
                          backgroundColor: locked
                            ? 'rgba(250,204,21,0.1)'
                            : selected
                            ? `${dom.accent}2c`
                            : 'rgba(255,255,255,0.05)',
                          borderColor: locked
                            ? 'rgba(250,204,21,0.28)'
                            : selected
                            ? `${dom.accent}66`
                            : 'rgba(255,255,255,0.07)',
                        },
                      ]}
                    >
                      {renderTrackIcon(dom.id, locked ? '#94a3b8' : selected ? dom.accent : '#94a3b8', 18)}
                    </View>

                    <View style={styles.tileTopRight}>
                      {locked ? (
                        <View style={styles.lockPill}>
                          <Lock size={10} color="#FACC15" />
                          <AppText variant="eyebrow" weight="extraBold" color="#FACC15" style={styles.lockCap}>
                            ASMR
                          </AppText>
                        </View>
                      ) : !preset.builtIn && !isEditing ? (
                        <View style={styles.customBtns}>
                          <Pressable
                            onPress={(e) => {
                              e.stopPropagation();
                              setEditingId(preset.id);
                              setEditingDraft(preset.name);
                            }}
                            style={styles.microIconBtn}
                            hitSlop={6}
                            accessibilityLabel={`Rename ${preset.name}`}
                          >
                            <Pencil size={12} color="#94a3b8" />
                          </Pressable>
                          <Pressable
                            onPress={(e) => {
                              e.stopPropagation();
                              deleteCustomPreset(preset.id);
                            }}
                            style={styles.microIconBtn}
                            hitSlop={6}
                            accessibilityLabel={`Delete ${preset.name}`}
                          >
                            <Trash2 size={12} color="#f87171" />
                          </Pressable>
                        </View>
                      ) : (
                        <EqualizerBars active={selected && isPlaying} color={dom.accent} />
                      )}
                    </View>
                  </View>

                  {/* Title & Category */}
                  {isEditing ? (
                    <View style={styles.renameWrap}>
                      <TextInput
                        value={editingDraft}
                        onChangeText={setEditingDraft}
                        style={styles.renameInput}
                        autoFocus
                        returnKeyType="done"
                        onSubmitEditing={commitRename}
                      />
                      <View style={styles.renameActions}>
                        <Pressable onPress={commitRename} style={styles.renameConfirm}>
                          <Check size={13} color="#06070b" strokeWidth={2.5} />
                        </Pressable>
                        <Pressable
                          onPress={() => setEditingId(null)}
                          style={styles.renameCancel}
                        >
                          <X size={13} color="#94a3b8" />
                        </Pressable>
                      </View>
                    </View>
                  ) : (
                    <View style={styles.tileBody}>
                      <AppText
                        variant="h3"
                        color={selected ? '#ffffff' : '#e2e8f0'}
                        numberOfLines={1}
                      >
                        {preset.name}
                      </AppText>
                      <AppText
                        variant="caption"
                        weight="semiBold"
                        color="#64748b"
                        style={styles.microText}
                        numberOfLines={1}
                      >
                        {preset.tag}
                      </AppText>
                    </View>
                  )}

                  {/* Footer: Layer count + Proportional Recipe Ribbon */}
                  <View style={styles.tileFooter}>
                    <View style={styles.tileMetaRow}>
                      <AppText
                        variant="eyebrow"
                        weight="extraBold"
                        color={locked ? '#FACC15' : '#64748b'}
                        style={styles.tileCat}
                      >
                        {locked ? 'SUPPORTER' : preset.category}
                      </AppText>
                      <AppText
                        variant="caption"
                        weight="semiBold"
                        color="#94a3b8"
                        style={styles.tileLayers}
                      >
                        {layers.length} layers
                      </AppText>
                    </View>

                    <View style={styles.miniSpectrum}>
                      {layers.map((l) => (
                        <View
                          key={l.id}
                          style={[
                            styles.miniSpectrumSeg,
                            {
                              flex: Math.max(0.1, preset.mix[l.id] ?? 0.1),
                              backgroundColor: l.accent,
                              opacity: selected ? 0.95 : 0.6,
                            },
                          ]}
                        />
                      ))}
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, overflow: 'hidden' },
  auraPrimary: {
    position: 'absolute',
    top: -140,
    left: '15%',
    width: 360,
    height: 360,
    borderRadius: 180,
    ...(Platform.OS === 'web' ? ({ filter: 'blur(95px)' } as object) : {}),
  },
  auraSecondary: {
    position: 'absolute',
    top: -60,
    right: '5%',
    width: 280,
    height: 280,
    borderRadius: 140,
    ...(Platform.OS === 'web' ? ({ filter: 'blur(95px)' } as object) : {}),
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 195,
    gap: 16,
    width: '100%',
    maxWidth: 780,
    alignSelf: 'center',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  eyebrow: {
    letterSpacing: 1.5,
  },
  microText: {
    fontSize: 11,
  },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  toastPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    height: 32,
    borderRadius: 99,
  },
  actionTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 34,
    borderRadius: 12,
    borderWidth: 1,
  },
  inlineInputRow: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    paddingHorizontal: 14,
    color: '#f8fafc',
    fontSize: 13,
    fontFamily: FONTS.regular,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  primaryConfirmBtn: {
    paddingHorizontal: 18,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearSearchBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Live Stage Card
  stageCard: {
    borderRadius: 28,
    padding: 18,
    borderWidth: 1,
    gap: 16,
  },
  stageTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  stageBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
  },
  statusDot: { width: 6, height: 6, borderRadius: 99 },
  statusChipText: {
    fontSize: 10,
    letterSpacing: 1,
  },
  stageTitle: {
    fontSize: 24,
    letterSpacing: -0.6,
  },
  stagePlayOrb: {
    width: 54,
    height: 54,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spectrumWrap: {
    flexDirection: 'row',
    height: 6,
    borderRadius: 99,
    overflow: 'hidden',
    gap: 3,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  spectrumEmpty: { flex: 1, backgroundColor: 'rgba(255,255,255,0.06)' },
  spectrumSegment: { height: '100%', borderRadius: 99 },
  stageFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  stageQuickActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  sparkleHint: { flexDirection: 'row', alignItems: 'center', gap: 5 },

  // Unlock Banner
  unlockBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(250,204,21,0.4)',
  },
  unlockBannerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  unlockCtaBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: '#FACC15',
  },

  // Filters
  filterRail: { gap: 6 },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    backgroundColor: 'rgba(255,255,255,0.03)',
  },

  // Bento Grid
  bentoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  sceneTile: {
    borderRadius: 22,
    padding: 14,
    borderWidth: 1,
    gap: 12,
    overflow: 'hidden',
    justifyContent: 'space-between',
  },
  tileWash: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '58%',
  },
  tileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tileIconBox: {
    width: 38,
    height: 38,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileTopRight: { flexDirection: 'row', alignItems: 'center' },
  lockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 99,
    backgroundColor: 'rgba(250,204,21,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(250,204,21,0.28)',
  },
  lockCap: {
    fontSize: 9,
    letterSpacing: 0.8,
  },
  customBtns: { flexDirection: 'row', gap: 6 },
  microIconBtn: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileBody: { gap: 2 },
  renameWrap: { gap: 8 },
  renameInput: {
    height: 34,
    borderRadius: 10,
    paddingHorizontal: 10,
    color: '#ffffff',
    fontSize: 13,
    fontFamily: FONTS.regular,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  renameActions: { flexDirection: 'row', gap: 6 },
  renameConfirm: {
    flex: 1,
    height: 26,
    borderRadius: 8,
    backgroundColor: '#34d399',
    alignItems: 'center',
    justifyContent: 'center',
  },
  renameCancel: {
    flex: 1,
    height: 26,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileFooter: { gap: 7 },
  tileMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tileCat: {
    fontSize: 9,
    letterSpacing: 1,
  },
  tileLayers: {
    fontSize: 10,
  },
  miniSpectrum: {
    flexDirection: 'row',
    height: 5,
    borderRadius: 99,
    overflow: 'hidden',
    gap: 2,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  miniSpectrumSeg: { height: '100%', borderRadius: 99 },

  // Empty State
  emptyCard: {
    borderRadius: 22,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
    gap: 8,
  },
  emptySub: { textAlign: 'center', maxWidth: 270 },
  emptyBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, marginTop: 4 },
});