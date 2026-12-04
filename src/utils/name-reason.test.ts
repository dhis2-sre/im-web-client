import { nameReason, nameRefusal, prefixReason } from './name-reason.ts'

describe('nameReason', () => {
    test.each([
        ['name must be at most 31 characters in group "play"', 'Use 31 characters or fewer'],
        ['a deployment named "x" already exists in group "play"', 'Another instance in this group has this name'],
        ['a preset named "x" already exists in group "play"', 'Another preset in this group has this name'],
        [
            "name must be at most 63 characters of lowercase letters, digits and '-', start with a letter and end with a letter or digit",
            'Use only lowercase letters, numbers and hyphens, starting with a letter and ending with a letter or number',
        ],
        ['something new', 'Something new'],
    ])('%s', (reason, copy) => {
        expect(nameReason(reason)).toBe(copy)
    })
})

describe('prefixReason', () => {
    test('asks for the name format', () => {
        expect(prefixReason("\"Bbb-1\" isn't a valid name: name must consist of lowercase letters, digits and '-', start with a letter and end with a letter or digit")).toBe(
            'Use only lowercase letters, numbers and hyphens, starting with a letter and ending with a letter or number'
        )
    })

    test('passes other reasons through with a capital', () => {
        expect(prefixReason('something new')).toBe('Something new')
    })
})

describe('nameRefusal', () => {
    test("puts a refusal about the name in the form's words", () => {
        expect(nameRefusal('a preset named "x" already exists in group "play"')).toBe('Another preset in this group has this name')
        expect(nameRefusal('name must be at most 31 characters in group "play"')).toBe('Use 31 characters or fewer')
    })

    test('leaves any other refusal as the server said it', () => {
        expect(nameRefusal('DATABASE_SIZE must be at most 10 characters')).toBe('DATABASE_SIZE must be at most 10 characters')
    })
})
