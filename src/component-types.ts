import type { NeuIconKey } from './foundation/icons';
import type NeuAlert from './alert/AlertControl.vue';
import type NeuAvatar from './avatar/AvatarControl.vue';
import type NeuBadge from './badge/BadgeControl.vue';
import type NeuBottomSheet from './bottom-sheet/BottomSheetControl.vue';
import type NeuButtonGroup from './button-group/ButtonGroupControl.vue';
import type NeuCard from './card/CardControl.vue';
import type NeuChip from './chip/ChipControl.vue';
import type NeuCompare from './compare/CompareControl.vue';
import type NeuEmptyState from './empty-state/EmptyStateControl.vue';
import type NeuFormField from './form-field/FormFieldControl.vue';
import type NeuScrollArea from './panel/ScrollAreaControl.vue';
import type NeuProgressBar from './progress-bar/ProgressBarControl.vue';
import type NeuScrollTop from './scroll-top/ScrollTopControl.vue';
import type NeuSpinner from './spinner/SpinnerControl.vue';
import type NeuStatsCard from './stats-card/StatsCardControl.vue';
import type NeuTag from './tag/TagControl.vue';

// Keep the public aliases in sync with the props accepted by each control.
export type NeuAlertTone = NonNullable<InstanceType<typeof NeuAlert>['$props']['tone']>;
export type NeuAlertVariant = NonNullable<InstanceType<typeof NeuAlert>['$props']['variant']>;
export type NeuAvatarSize = NonNullable<InstanceType<typeof NeuAvatar>['$props']['size']>;
export type NeuAvatarShape = NonNullable<InstanceType<typeof NeuAvatar>['$props']['shape']>;
export type NeuAvatarColor = NonNullable<InstanceType<typeof NeuAvatar>['$props']['color']>;
export type NeuAvatarStatus = NonNullable<InstanceType<typeof NeuAvatar>['$props']['status']>;
export type NeuBadgeTone = NonNullable<InstanceType<typeof NeuBadge>['$props']['tone']>;
export type NeuBadgeVariant = NonNullable<InstanceType<typeof NeuBadge>['$props']['variant']>;
export type NeuBadgeSize = NonNullable<InstanceType<typeof NeuBadge>['$props']['size']>;
export type NeuBottomSheetSize = NonNullable<InstanceType<typeof NeuBottomSheet>['$props']['size']>;
export type NeuButtonGroupOrientation = NonNullable<
  InstanceType<typeof NeuButtonGroup>['$props']['orientation']
>;
export type NeuCardPadding = NonNullable<InstanceType<typeof NeuCard>['$props']['padding']>;
export type NeuChipTone = NonNullable<InstanceType<typeof NeuChip>['$props']['tone']>;
export type NeuChipSize = NonNullable<InstanceType<typeof NeuChip>['$props']['size']>;
export type NeuCompareOrientation = NonNullable<
  InstanceType<typeof NeuCompare>['$props']['orientation']
>;
export type NeuEmptyStateSize = NonNullable<InstanceType<typeof NeuEmptyState>['$props']['size']>;
export type NeuEmptyStateTone = NonNullable<InstanceType<typeof NeuEmptyState>['$props']['tone']>;
export type NeuFormFieldSize = NonNullable<InstanceType<typeof NeuFormField>['$props']['size']>;
export type NeuScrollAreaVariant = NonNullable<InstanceType<typeof NeuScrollArea>['$props']['variant']>;
export type NeuProgressTone = NonNullable<InstanceType<typeof NeuProgressBar>['$props']['tone']>;
export type NeuScrollTopTarget = NonNullable<InstanceType<typeof NeuScrollTop>['$props']['target']>;
export type NeuScrollTopBehavior = NonNullable<InstanceType<typeof NeuScrollTop>['$props']['behavior']>;
export type NeuSpinnerTone = NonNullable<InstanceType<typeof NeuSpinner>['$props']['tone']>;
export type NeuStatsTrend = NonNullable<InstanceType<typeof NeuStatsCard>['$props']['trend']>;
export type NeuTagTone = NonNullable<InstanceType<typeof NeuTag>['$props']['tone']>;
export type NeuTagVariant = NonNullable<InstanceType<typeof NeuTag>['$props']['variant']>;

export interface NeuToggleOption<T = unknown> {
  label: string;
  value: T;
  icon?: NeuIconKey;
  disabled?: boolean;
}
