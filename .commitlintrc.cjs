const config = {
  extends: ['@commitlint/config-conventional'],
  formatter: '@commitlint/format',
  rules: {
    'scope-empty': [2, 'always'],
    'no-empty-brackets': [2, 'always'],
    'type-enum': [2, 'always', ['feat', 'fix', 'chore', 'ci', 'docs', 'test']],
    'subject-case': [0],
  },
  plugins: [
    /** This plugin is used to prevent empty brackets in the headed which is not caught by the scope-empty rule. */
    {
      rules: {
        'no-empty-brackets': ({ header }) => {
          if (!header) {
            return [true];
          }

          const hasEmptyBrackets = header.includes('()');
          return [!hasEmptyBrackets, "header must not contain empty brackets '()'"];
        },
      },
    },
  ],
};

module.exports = config;