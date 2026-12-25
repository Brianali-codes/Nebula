import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Check, Globe, Search, X } from 'lucide-react-native';
import { useMixer } from '../context/MixerContext';
import { FONTS } from '../constants/mixerData';
import {
  detectSystemLocale,
  getLanguageOption,
  SUPPORTED_LANGUAGES,
  useT,
  type LanguagePreference,
} from '../i18n';
import { AppText } from './AppText';
import { haptics } from '../utils/haptics';

interface LanguagePickerModalProps {
  visible: boolean;
  onClose: () => void;
}

export function LanguagePickerModal({ visible, onClose }: LanguagePickerModalProps) {
  const { theme, dominantAccent, updatePrefs } = useMixer();
  const { t, languagePref } = useT();
  const [query, setQuery] = useState('');

  const systemLangName = getLanguageOption(detectSystemLocale()).nativeName;

  const filteredLanguages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SUPPORTED_LANGUAGES;
    return SUPPORTED_LANGUAGES.filter(
      (lang) =>
        lang.nativeName.toLowerCase().includes(q) ||
        lang.englishName.toLowerCase().includes(q) ||
        lang.code.toLowerCase().includes(q)
    );
  }, [query]);

  const handleClose = () => {
    setQuery('');
    onClose();
  };

  const handleSelect = (next: LanguagePreference) => {
    haptics.tick();
    updatePrefs({ language: next });
    setQuery('');
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <Pressable style={styles.backdrop} onPress={handleClose}>
        <Pressable
          style={[styles.sheet, { backgroundColor: theme.card }]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Globe size={18} color={dominantAccent} />
              <AppText variant="h3" color="#ffffff">
                {t('settings.selectLanguage')}
              </AppText>
            </View>
            <Pressable onPress={handleClose} hitSlop={10} style={styles.closeBtn}>
              <X size={18} color="#94a3b8" />
            </Pressable>
          </View>

          <View style={styles.searchWrap}>
            <View style={styles.searchBox}>
              <Search size={14} color="#71717a" />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={t('settings.searchLanguage')}
                placeholderTextColor="#71717a"
                style={styles.searchInput}
                autoCorrect={false}
              />
              {query.length > 0 && (
                <Pressable onPress={() => setQuery('')} hitSlop={8}>
                  <X size={14} color="#94a3b8" />
                </Pressable>
              )}
            </View>
          </View>

          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {!query.trim() && (
              <Pressable
                onPress={() => handleSelect('system')}
                style={[
                  styles.row,
                  languagePref === 'system' && {
                    backgroundColor: `${dominantAccent}18`,
                    borderColor: `${dominantAccent}66`,
                  },
                ]}
              >
                <View style={styles.rowText}>
                  <AppText variant="body" weight="bold" color="#ffffff">
                    {t('settings.languageSystem')}
                  </AppText>
                  <AppText variant="caption" color="#94a3b8">
                    {t('settings.languageSystemSub', { lang: systemLangName })}
                  </AppText>
                </View>
                {languagePref === 'system' && <Check size={18} color={dominantAccent} />}
              </Pressable>
            )}

            {filteredLanguages.map((lang) => {
              const selected = languagePref === lang.code;
              return (
                <Pressable
                  key={lang.code}
                  onPress={() => handleSelect(lang.code)}
                  style={[
                    styles.row,
                    selected && {
                      backgroundColor: `${dominantAccent}18`,
                      borderColor: `${dominantAccent}66`,
                    },
                  ]}
                >
                  <View style={styles.rowText}>
                    <AppText variant="body" weight="bold" color="#ffffff">
                      {lang.nativeName}
                    </AppText>
                    <AppText variant="caption" color="#94a3b8">
                      {lang.englishName}
                    </AppText>
                  </View>
                  {selected && <Check size={18} color={dominantAccent} />}
                </Pressable>
              );
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  sheet: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    maxHeight: '80%',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.07)',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 4,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    borderRadius: 13,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  searchInput: {
    flex: 1,
    color: '#ffffff',
    fontSize: 13,
    fontFamily: FONTS.regular,
    paddingVertical: 0,
  },
  list: {
    paddingHorizontal: 14,
  },
  listContent: {
    paddingVertical: 10,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  rowText: {
    gap: 2,
  },
});