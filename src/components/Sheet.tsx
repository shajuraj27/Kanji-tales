import { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MAX_W } from './ui';
import { useTheme } from '../lib/theme';

export function Sheet({
  visible,
  onClose,
  children,
  header,
}: {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  header?: ReactNode;
}) {
  const p = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: p.overlay }]} onPress={onClose} />
        <View
          style={{
            width: '100%',
            maxWidth: MAX_W,
            alignSelf: 'center',
            maxHeight: '90%',
            backgroundColor: p.bg,
            borderTopLeftRadius: 22,
            borderTopRightRadius: 22,
            paddingBottom: insets.bottom,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: p.line,
          }}
        >
          <Pressable onPress={onClose} style={{ alignItems: 'center', paddingTop: 10, paddingBottom: 4 }} hitSlop={10}>
            <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: p.line }} />
          </Pressable>
          {header}
          <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 28 }} showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
