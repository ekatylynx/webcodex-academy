import postcss, { type Root, type Rule } from 'postcss'

import type { CssCheckDefinition } from './button-task'

export interface CssCheckResult {
  id: string
  title: string
  passed: boolean
  message: string
}

// Сравниваем без учёта регистра и пробелов между аргументами RGB.
function normalizeValue(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, '')
}

function matchesSelector(rule: Rule, selector: string): boolean {
  return rule.selectors.some((item) => item.trim() === selector)
}

/**
 * Открытая учебная проверка исходного CSS по AST PostCSS.
 * Она НЕ запускает непроверенный код, НЕ оценивает реальные
 * computed styles и НЕ подходит для официального зачёта.
 */
export function checkCss(
  source: string,
  checks: readonly CssCheckDefinition[],
): CssCheckResult[] {
  let root: Root

  try {
    root = postcss.parse(source, { from: 'styles.css' })
  } catch (error) {
    return [{
      id: 'syntax',
      title: 'Корректный синтаксис CSS',
      passed: false,
      message: error instanceof Error ? error.message : 'Ошибка синтаксиса CSS',
    }]
  }

  return checks.map((check) => {
    let actualValue: string | undefined

    // Последнее встретившееся объявление совпадающего селектора.
    // Этот упрощённый вариант не моделирует весь CSS cascade.
    root.walkRules((rule) => {
      if (!matchesSelector(rule, check.selector)) return

      rule.walkDecls((decl) => {
        if (decl.parent !== rule) return

        const isBackgroundShorthand =
          check.property === 'background-color' && decl.prop === 'background'

        if (decl.prop === check.property || isBackgroundShorthand) {
          actualValue = decl.value
        }
      })
    })

    const candidate = actualValue
    const passed = typeof candidate === 'string' && check.acceptedValues.some(
      (value) => normalizeValue(value) === normalizeValue(candidate),
    )

    return {
      id: check.id,
      title: check.title,
      passed,
      message: passed ? 'Условие выполнено' : check.hint,
    }
  })
}
