pipeline {
    agent {
        docker {
            image 'mcr.microsoft.com/playwright:v1.59.1-noble'
            args '--init --ipc=host'
        }
    }

    environment {
        CI          = 'true'
        TEST_ENV    = 'staging'
    }

    triggers {
        cron('H 2 * * *')
    }

    stages {
        stage('Install') {
            steps {
                sh 'npm ci'
            }
        }

        stage('Lint & Typecheck') {
            steps {
                sh 'npm run lint && npx tsc --noEmit'
            }
        }

        stage('PR Tests') {
            when { changeRequest() }
            steps {
                sh 'npx playwright test --project=chromium --project=chromium-no-auth --tag "@smoke or @critical or @api"'
            }
        }

        stage('Regression Tests') {
            when {
                allOf {
                    branch 'main'
                    not { triggeredBy 'TimerTrigger' }
                }
            }
            steps {
                sh 'npx playwright test --project=chromium --project=chromium-no-auth --tag "not @slow"'
            }
        }

        stage('Nightly Tests') {
            when { triggeredBy 'TimerTrigger' }
            steps {
                sh 'npx playwright test --project=chromium --project=chromium-no-auth --tag "not @visual"'
            }
        }

        stage('Percy Visual Tests') {
            when { triggeredBy 'TimerTrigger' }
            environment {
                PERCY_TOKEN = credentials('percy-token')
            }
            steps {
                sh 'npx percy exec -- npx playwright test --tag @visual --project=chromium'
            }
        }
    }

    post {
        always {
            junit 'test-results/junit-results.xml'
            archiveArtifacts artifacts: 'playwright-report/**', allowEmptyArchive: true
            archiveArtifacts artifacts: 'test-results/**', allowEmptyArchive: true
            publishHTML(target: [
                reportName: 'Playwright Report',
                reportDir: 'playwright-report',
                reportFiles: 'index.html',
                keepAll: true,
                alwaysLinkToLastBuild: true,
            ])
        }
    }
}
