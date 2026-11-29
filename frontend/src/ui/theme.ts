import { ActionIcon, Alert, Badge, Button, Card, Checkbox, CheckboxIndicator, Combobox, createTheme, Drawer, EmptyState, Indicator, Menu, mergeThemeOverrides, Modal, NumberFormatter, Paper, Popover, Scroller, SegmentedControl, Switch, Tabs, Tooltip, type MantineTransition, type TransitionProps } from '@mantine/core';
import { clsx } from 'clsx';
import type React from 'react';
import { baseTheme, cssVariablesResolver } from './base-theme';
import classes from './theme.module.css';

const defaultClickOutsideEvents = [ 'pointerdown', 'touchstart' ];

// like a shadcn dropdown: fade + slight zoom from where it opens (menus, selects, popovers)
const dropdownTransition: MantineTransition = {
  in: { opacity: 1, transform: 'scale(1)' },
  out: { opacity: 0, transform: 'scale(0.96)' },
  transitionProperty: 'opacity, transform',
};

const dropdownTransitionProps: Partial<Omit<TransitionProps, 'mounted'>> = {
  transition: dropdownTransition,
  duration: 150,
  exitDuration: 100,
  timingFunction: 'ease-out',
};

export const theme = mergeThemeOverrides(
  baseTheme,
  createTheme({
    // no animation for people who ask their system to reduce motion
    respectReducedMotion: true,
    components: {
      Paper: Paper.extend({
        classNames: (theme, props) => ({
          root: clsx(
            classes.paper,
            props.withBorder && classes.paperBorder
          ),
        }),
      }),
      Card: Card.extend({
        defaultProps: {
          shadow: 'sm',
          withBorder: true,
        },
      }),
      Scroller: Scroller.extend({
        classNames: (theme, props) => ({
          root: classes.scroller,
          control: classes.scrollerControl,
          chevron: classes.scrollerChevron,
        }),
      }),
      Tabs: Tabs.extend({
        classNames: (theme, props) => ({
          tab: classes.tabs,
        }),
        // primary is neutral and flips per color scheme, so text on it must flip too
        styles: (theme, props) => ({
          root: (props.color ? {} : { '--tabs-text-color': 'var(--mantine-primary-color-contrast)' }) as React.CSSProperties,
        }),
      }),
      Checkbox: Checkbox.extend({
        styles: (theme, props) => ({
          root: (props.color || props.iconColor ? {} : { '--checkbox-icon-color': 'var(--mantine-primary-color-contrast)' }) as React.CSSProperties,
        }),
      }),
      // Checkbox.Indicator (used alone, e.g. in Checkbox.Card) does not get the Checkbox styles:
      // without this its icon stays white on the near-white primary of the dark theme
      CheckboxIndicator: CheckboxIndicator.extend({
        styles: (theme, props) => ({
          indicator: (props.color || props.iconColor ? {} : { '--checkbox-icon-color': 'var(--mantine-primary-color-contrast)' }) as React.CSSProperties,
        }),
      }),
      Indicator: Indicator.extend({
        styles: (theme, props) => ({
          root: (props.color ? {} : { '--indicator-text-color': 'var(--mantine-primary-color-contrast)' }) as React.CSSProperties,
        }),
      }),
      Button: Button.extend({
        defaultProps: {
          variant: 'default',
        },
        classNames: (theme, props) => ({
          root: classes.button,
          section: classes.buttonSection,
        }),
      }),
      ActionIcon: ActionIcon.extend({
        classNames: (theme, props) => ({
          root: classes.actionIcon,
        }),
      }),
      Badge: Badge.extend({
        defaultProps: {
          bdrs: 'md',
        },
        classNames: (theme, props) => ({
          root: classes.badge,
        }),
      }),
      NumberFormatter: NumberFormatter.extend({
        defaultProps: {
          thousandSeparator: "'",
        },
      }),
      Alert: Alert.extend({
        classNames: (theme, props) => ({
          title: classes.alertTitle,
          message: classes.alertMessage,
        }),
      }),
      Popover: Popover.extend({
        defaultProps: {
          // default value 'mousedown' doesn't work with disabled buttons
          clickOutsideEvents: defaultClickOutsideEvents,
          shadow: 'md',
          transitionProps: dropdownTransitionProps,
        },
      }),
      Combobox: Combobox.extend({
        defaultProps: {
          transitionProps: dropdownTransitionProps,
        },
      }),
      PopoverDropdown: Popover.Dropdown.extend({
        defaultProps: {
          bg: 'light-dark(var(--mantine-color-white-3), var(--mantine-color-dark-6))',
        },
      }),
      ComboboxOption: Combobox.Option.extend({
        defaultProps: {
          fz: 'md',
          py: 'sm',
        },
      }),
      Menu: Menu.extend({
        defaultProps: {
          // default value 'mousedown' doesn't work with disabled buttons
          clickOutsideEvents: defaultClickOutsideEvents,
          transitionProps: dropdownTransitionProps,
        },
      }),
      Modal: Modal.extend({
        defaultProps: {
          transitionProps: { transition: 'pop', duration: 180, exitDuration: 120, timingFunction: 'ease-out' },
        },
      }),
      Drawer: Drawer.extend({
        defaultProps: {
          transitionProps: { duration: 200, exitDuration: 150, timingFunction: 'ease-out' },
        },
      }),
      Tooltip: Tooltip.extend({
        defaultProps: {
          fz: 'md',
          px: 'md',
          py: 'sm',
          lh: 'xs',
          maw: 300,
          style: {
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
          },
          events: { hover: true, focus: true, touch: true },
          transitionProps: { duration: 0 },
        },
      }),
      Switch: Switch.extend({
        defaultProps: {
          // the inner dot of the thumb sits off-center at this size: plain thumb instead
          withThumbIndicator: false,
        },
        classNames: {
          track: classes.switchTrack,
          thumb: classes.switchThumb,
          label: classes.switchLabel,
        },
      }),
      SegmentedControl: SegmentedControl.extend({
        classNames: (theme, props) => ({
          root: classes.segmentedControl,
          indicator: classes.segmentedIndicator,
          label: classes.segmentedLabel,
        }),
      }),
      EmptyState: EmptyState.extend({
        classNames: (theme, props) => ({
          root: classes.emptyState,
          title: classes.emptyStateTitle,
        }),
      }),
    },
  }),
);

export { cssVariablesResolver };
