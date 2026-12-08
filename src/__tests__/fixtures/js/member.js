// Member expressions are recognized as gettext calls.
const a = i18n.gettext('Member gettext');
const b = this.pgettext('member context', 'Member pgettext');
const c = window.vuepo.ngettext('Member singular', 'Member plural', 2);
const d = vuepo.npgettext('member context', 'Member singular', 'Member plural', 2);

// Computed member access is not recognized and is silently ignored.
i18n['gettext']('Computed gettext');

// Strings, template literals without interpolation, and unicode are supported.
gettext('single "quotes" and escaped \'quotes\'');
gettext(`template literal`);
gettext('unicode ✅ ünïcødé');
gettext`tagged ${'interpolation'} template`;
gettext`tagged template without interpolation`;
gettext(t`tagged interpolation ${'value'}`);

// Unrelated functions are ignored.
foo('ignored');
foo.bar('ignored');
