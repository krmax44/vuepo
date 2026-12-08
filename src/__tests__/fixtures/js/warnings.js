// Wrong argument counts
gettext();
gettext('Too', 'many');
ngettext('Only singular');
ngettext('Singular', 'Plural');
ngettext('Singular', 'Plural', 2, 'extra');
pgettext('Only context');
pgettext('Context', 'Id', 'extra');
npgettext('Context', 'Singular', 'Plural');
npgettext('Context', 'Singular', 'Plural', 2, 'extra');

// Invalid argument types
gettext(42);
gettext(variable);
gettext(`${interpolated}`);
gettext(String('wrapped'));
gettext(otherTag`interpolated ${value}`);
ngettext(t`${n} item`, 42, n);
i18n.gettext(null);
