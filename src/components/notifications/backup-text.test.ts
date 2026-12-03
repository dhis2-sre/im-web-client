import { backupText } from './backup-text.ts'

describe('backupText', () => {
    it('names the instance a backup belongs to rather than its file', () => {
        const name = 'backups/test-instance/2026-11-23-1206.pgc'
        expect(backupText(name, 'started')).toBe('Backing up test-instance…')
        expect(backupText(name, 'success')).toBe('Backed up test-instance')
        expect(backupText(name, 'error')).toBe("Couldn't back up test-instance")
    })

    it('leaves a normal database to the usual wording', () => {
        expect(backupText('sierra-leone/2.42.sql.gz', 'success')).toBeUndefined()
        expect(backupText('backups.sql.gz', 'error')).toBeUndefined()
    })
})
