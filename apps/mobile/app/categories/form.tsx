import { useValue } from '@legendapp/state/react';
import {
  categoryIconNames,
  categoryNameMaxLength,
  customCategoryColors,
  type CategoryIconName,
  type CustomCategoryColor,
} from '@repo/types';
import { formChanged } from '@repo/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { CategoryIcon } from '@/components/categories/category-icon';
import { Button } from '@/components/ui/button';
import { HeaderIconButton } from '@/components/ui/header-icon-button';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Page, PageActions, PageScroll } from '@/components/ui/page';
import { Press } from '@/components/ui/press';
import { Segmented } from '@/components/ui/segmented';
import { Text } from '@/components/ui/text';
import { useDiscardGuard } from '@/hooks/use-discard-guard';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { useAuth } from '@/lib/auth/auth-context';
import { settleNewCategory } from '@/lib/categories/new-category';
import { categoriesForUser$ } from '@/lib/finance/selectors';
import { openSheet } from '@/lib/sheet/sheet-store';
import {
  createCategory,
  deleteCategory,
  updateCategory,
} from '@/lib/supabase/categories';
import { tid } from '@/lib/test-ids';

type Kind = 'expense' | 'income';

const KINDS = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
] as const;
const ICON_GAP = 6;
const SWATCH = 34;
/** Exact radii, no `rounded-full` (radius 99999): with it Android drew only the ring's corner arcs (#9). */
const RING = 42;

function isIcon(value: string | null | undefined): value is CategoryIconName {
  return (categoryIconNames as readonly string[]).includes(value ?? '');
}

function isColour(value: string | null | undefined): value is CustomCategoryColor {
  return (customCategoryColors as readonly string[]).includes(value ?? '');
}

export default function CategoryFormScreen() {
  const params = useLocalSearchParams<{
    id?: string;
    type?: Kind;
  }>();
  const { user } = useAuth();
  const tokens = useThemeTokens();
  const { width } = useWindowDimensions();
  const categories = useValue(categoriesForUser$(user?.id ?? null));
  const existing =
    categories.find(
      (category) => category.id === params.id && category.userId === user?.id,
    ) ?? null;
  const opened = {
    kind: (existing?.type === 'income' || params.type === 'income' ? 'income' : 'expense') as Kind,
    name: existing?.name ?? '',
    icon: isIcon(existing?.icon) ? existing.icon : ('package-variant' as CategoryIconName),
    colour: isColour(existing?.color) ? existing.color : customCategoryColors[8],
  };
  const [kind, setKind] = useState<Kind>(opened.kind);
  const [name, setName] = useState(opened.name);
  const [icon, setIcon] = useState<CategoryIconName>(opened.icon);
  const [colour, setColour] = useState<CustomCategoryColor>(opened.colour);
  const [saving, setSaving] = useState(false);
  const hydrated = useRef(existing !== null);
  useEffect(() => {
    if (!existing || hydrated.current) return;
    hydrated.current = true;
    setKind(existing.type === 'income' ? 'income' : 'expense');
    setName(existing.name);
    if (isIcon(existing.icon)) setIcon(existing.icon);
    if (isColour(existing.color)) setColour(existing.color);
  }, [existing]);
  const leave = useDiscardGuard(formChanged(opened, { kind, name, icon, colour }));
  const named = name.trim().length > 0;
  const waiting = Boolean(params.id) && !existing;
  const iconWidth = Math.floor((width - 40 - ICON_GAP * 6) / 7);
  const swatchCell = Math.floor((width - 40 + 8) / 8);

  useEffect(() => () => settleNewCategory(null), []);

  const save = async () => {
    if (!named) return;
    setSaving(true);
    try {
      if (existing) {
        await updateCategory(existing.id, { name, icon, color: colour });
      } else settleNewCategory(await createCategory({ name, icon, color: colour, type: kind }));
      leave(() => router.back());
    } catch (error) {
      Alert.alert(
        'Not saved',
        error instanceof Error ? error.message : 'Try again.',
      );
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!existing) return;
    const confirmed = await openSheet({
      kind: 'confirm',
      title: `Delete ${existing.name}?`,
      message: 'Transactions already in it keep it. It leaves your lists and pickers.',
      confirmLabel: 'Delete',
      cancelLabel: 'Keep it',
      destructive: true,
    });
    if (!confirmed) return;
    try {
      await deleteCategory(existing.id);
      leave(() => router.dismissTo('/categories'));
    } catch (error) {
      Alert.alert('Not saved', error instanceof Error ? error.message : 'Try again.');
    }
  };

  return (
    <Page
      headerScrolls
      screen="activity"
      kind="pushed"
      title={existing || params.id ? 'Edit category' : 'New category'}
      trailing={
        existing ? (
          <HeaderIconButton
            testID={tid('activity', 'category-form', 'delete')}
            icon="trash-can-outline"
            accessibilityLabel={`Delete ${existing.name}`}
            onPress={() => void remove()}
          />
        ) : undefined
      }
    >
      <PageScroll
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-4 px-screen pb-6"
      >
        {existing || params.id ? null : (
          <Segmented
            screen="activity"
            name="category-kind"
            options={KINDS}
            value={kind}
            onChange={setKind}
            accessibilityLabel="Category type"
          />
        )}
        <View className="gap-1.5">
          <Text variant="caps" className="text-muted">
            Name
          </Text>
          <View className="h-[60px] flex-row items-center gap-2.5 rounded-tile border-2 border-foreground bg-card pl-2 pr-4">
            <View
              className="h-[42px] w-[42px] items-center justify-center rounded-full"
              style={{ backgroundColor: colour }}
            >
              <CategoryIcon icon={icon} on={colour} />
            </View>
            <TextInput
              testID={tid('activity', 'category-form', 'name')}
              accessibilityLabel="Name"
              value={name}
              onChangeText={(text) => setName(text.slice(0, categoryNameMaxLength))}
              maxLength={categoryNameMaxLength}
              placeholder="e.g. Pet care"
              placeholderTextColor={tokens.muted}
              returnKeyType="done"
              className="h-full min-w-0 flex-1 font-display-semibold text-[17px] text-foreground"
            />
            <Text
              variant="meta"
              className={`font-display-semibold ${name.length >= categoryNameMaxLength ? 'text-state-destructive' : 'text-muted'}`}
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {`${name.length} / ${categoryNameMaxLength}`}
            </Text>
          </View>
          <Text variant="meta" className="px-1 text-muted">
            {named ? 'Shows like this in lists and charts' : 'Give it a name to save'}
          </Text>
        </View>

        <View className="gap-2">
          <Text variant="caps" className="text-muted">
            Icon
          </Text>
          <View
            accessibilityLabel="Icon"
            className="flex-row flex-wrap"
            style={{ gap: ICON_GAP }}
          >
            {categoryIconNames.map((glyph) => {
              const selected = glyph === icon;
              return (
                <Press
                  key={glyph}
                  testID={tid('activity', 'category-form', 'icon', glyph)}
                  accessibilityLabel={`Icon ${glyph.replaceAll('-', ' ')}`}
                  accessibilityState={{ selected }}
                  pressedClassName={selected ? 'bg-primary-pressed' : 'bg-sand-light'}
                  className={`items-center justify-center rounded-[14px] ${selected ? 'bg-primary' : 'bg-card'}`}
                  style={{ width: iconWidth, height: 44 }}
                  onPress={() => setIcon(glyph)}
                >
                  <CategoryIcon
                    icon={glyph}
                    on={null}
                    size={22}
                    color={selected ? tokens.primaryForeground : tokens.foreground}
                  />
                </Press>
              );
            })}
          </View>
        </View>

        <View className="gap-2">
          <Text variant="caps" className="text-muted">
            Colour
          </Text>
          <View
            accessibilityLabel="Colour"
            className="-mx-1 flex-row flex-wrap"
          >
            {customCategoryColors.map((hex, index) => {
              const selected = hex === colour;
              return (
                <Press
                  key={hex}
                  testID={tid('activity', 'category-form', 'colour', index)}
                  accessibilityLabel={`Colour ${hex}`}
                  accessibilityState={{ selected }}
                  pressedScale={0.94}
                  className="h-11 items-center justify-center"
                  style={{ width: swatchCell }}
                  onPress={() => setColour(hex)}
                >
                  <View
                    className={`items-center justify-center border-2 ${selected ? 'border-foreground' : 'border-transparent'}`}
                    style={{ width: RING, height: RING, borderRadius: RING / 2 }}
                  >
                    <View
                      className="items-center justify-center"
                      style={{
                        width: SWATCH,
                        height: SWATCH,
                        borderRadius: SWATCH / 2,
                        backgroundColor: hex,
                      }}
                    >
                      {selected ? (
                        <IconSymbol name="check" size={18} color={tokens.onCategory} />
                      ) : null}
                    </View>
                  </View>
                </Press>
              );
            })}
          </View>
        </View>
      </PageScroll>
      <PageActions>
        <Button
          testID={tid('activity', 'category-form', 'save')}
          className="flex-1"
          icon="check"
          label={existing ? 'Save changes' : 'Create category'}
          loading={saving}
          disabled={!named || waiting}
          pinned
          onPress={() => void save()}
        />
      </PageActions>
    </Page>
  );
}
