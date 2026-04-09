import { faker } from '@faker-js/faker';

export class UserFactory {
    static newProfile(): { displayName: string; bio: string; email: string } {
        return {
            displayName: faker.person.fullName(),
            bio: faker.lorem.sentence(),
            email: faker.internet.email(),
        };
    }
}
