import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'

import HomePage from '../HomePage.vue'
import { demoClinics, demoPosts } from '@/mocks/demo-data'

describe('HomePage', () => {
  it('renders the feed, the clinics and clearly labelled ads', () => {
    const wrapper = mount(HomePage)

    expect(wrapper.get('h1').text()).toContain('Сообщество')
    expect(wrapper.findAll('[data-test="post"]')).toHaveLength(demoPosts.length)
    expect(wrapper.findAll('[data-test="clinic"]')).toHaveLength(demoClinics.length)

    const ads = wrapper.findAll('[data-test="ad-slot"]')
    expect(ads).toHaveLength(3)
    ads.forEach((ad) => expect(ad.text()).toContain('Реклама'))
  })

  it('likes a post', async () => {
    const wrapper = mount(HomePage)
    const like = wrapper.get('[data-test="like"]')

    await like.trigger('click')

    expect(like.text()).toContain(String(demoPosts[0]!.likes + 1))
  })

  it('filters clinics by city', async () => {
    const wrapper = mount(HomePage)

    await wrapper.get('select').setValue('Гюмри')

    const clinics = wrapper.findAll('[data-test="clinic"]')
    expect(clinics).toHaveLength(1)
    expect(clinics[0]!.text()).toContain('Ширак')
  })
})
