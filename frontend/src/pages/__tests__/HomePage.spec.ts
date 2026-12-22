import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'

import HomePage from '../HomePage.vue'

describe('HomePage', () => {
  it('renders the project name', () => {
    const wrapper = mount(HomePage)

    expect(wrapper.get('h1').text()).toBe('Pet.am')
  })
})
