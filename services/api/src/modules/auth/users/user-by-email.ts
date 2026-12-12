import type { Repository } from 'typeorm'
import type { User } from '../entities/user.entity.js'

/** Whatever its case, as users_email_lower_key. */
export function userByEmail(users: Repository<User>, email: string): Promise<User | null> {
  return users.createQueryBuilder('user').where('lower(user.email) = lower(:email)', { email }).getOne()
}
