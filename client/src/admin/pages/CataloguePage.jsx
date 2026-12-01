import { useSearchParams } from "react-router-dom";
import AdminResourcePage from "../components/resources/AdminResourcePage.jsx";
import { adminService } from "../../services/adminService.js";

export function CataloguePage() {
  const [params, setParams] = useSearchParams();
  const selected = params.get('resource') || 'categories';
  const resources = {
    categories: { title: 'Categories', service: adminService.categories, columns: [{ key: 'name', label: 'Name' }, { key: 'slug', label: 'Slug' }, { key: 'description', label: 'Description' }, { key: 'active', label: 'Active' }] },
    amenities: { title: 'Amenities', service: adminService.amenities, columns: [{ key: 'name', label: 'Name' }, { key: 'icon', label: 'Icon' }, { key: 'group', label: 'Group' }, { key: 'active', label: 'Active' }] },
    cities: { title: 'Cities', service: adminService.cities, columns: [{ key: 'name', label: 'City' }, { key: 'state', label: 'State' }, { key: 'popular', label: 'Popular' }, { key: 'active', label: 'Active' }] },
    banners: { title: 'Banners', service: adminService.banners, columns: [{ key: 'title', label: 'Title' }, { key: 'subtitle', label: 'Subtitle' }, { key: 'placement', label: 'Placement' }, { key: 'active', label: 'Active' }] },
    faqs: { title: 'FAQs', service: adminService.faqs, columns: [{ key: 'question', label: 'Question' }, { key: 'category', label: 'Category' }, { key: 'order', label: 'Order' }, { key: 'active', label: 'Active' }] },
    pages: { title: 'CMS pages', service: adminService.cmsPages, columns: [{ key: 'title', label: 'Title' }, { key: 'slug', label: 'Slug' }, { key: 'updatedAt', label: 'Updated', date: true }, { key: 'published', label: 'Published' }] },
  };
  const resource = resources[selected] || resources.categories;
  const contentFields = selected === 'faqs' ? [{ name: 'question', label: 'Question' }, { name: 'answer', label: 'Answer', type: 'textarea' }, { name: 'category', label: 'Category', required: false }] : selected === 'pages' ? [{ name: 'title', label: 'Page title' }, { name: 'slug', label: 'Slug', required: false }, { name: 'content', label: 'Content', type: 'textarea', required: false }] : selected === 'banners' ? [{ name: 'title', label: 'Title' }, { name: 'subtitle', label: 'Subtitle', required: false }, { name: 'linkUrl', label: 'Destination URL', required: false }, { name: 'placement', label: 'Placement', type: 'select', required: false, options: [{ value: 'hero', label: 'Hero' }, { value: 'offer', label: 'Offer' }, { value: 'promo', label: 'Promotion' }, { value: 'footer', label: 'Footer' }] }] : selected === 'cities' ? [{ name: 'name', label: 'City name' }, { name: 'state', label: 'State', required: false }] : selected === 'amenities' ? [{ name: 'name', label: 'Amenity name' }, { name: 'icon', label: 'Icon name', required: false }, { name: 'group', label: 'Applies to', type: 'select', required: false, options: [{ value: 'hotel', label: 'Hotel' }, { value: 'room', label: 'Room' }, { value: 'both', label: 'Both' }] }] : [{ name: 'name', label: 'Name' }, { name: 'description', label: 'Description', type: 'textarea', required: false }];
  const create = { label: `Add ${resource.title.toLowerCase().replace(/s$/, '')}`, submit: (payload) => resource.service.create(payload), fields: contentFields };
  const edit = { label: `Edit ${resource.title.toLowerCase().replace(/s$/, '')}`, submit: (id, payload) => resource.service.update(id, payload), fields: selected === 'pages' ? contentFields.filter((field) => field.name !== 'slug') : contentFields };
  const activeKey = selected === 'pages' ? 'published' : 'active';
  const actions = [
    { label: selected === 'pages' ? 'Unpublish' : 'Deactivate', tone: 'danger', confirm: true, disabled: (row) => row[activeKey] === false, run: (row) => resource.service.update(row._id || row.id, { [activeKey]: false }) },
    { label: selected === 'pages' ? 'Publish' : 'Activate', disabled: (row) => row[activeKey] === true, run: (row) => resource.service.update(row._id || row.id, { [activeKey]: true }) },
    { label: 'Delete', tone: 'danger', confirm: true, run: (row) => resource.service.remove(row._id || row.id) },
  ];
  return <div className="admin-page"><div className="admin-page-heading"><div><span className="admin-eyebrow">PLATFORM CONTENT</span><h1>Master data & CMS</h1><p>Maintain the catalogue and customer-facing site content.</p></div><select className="admin-select" value={selected} onChange={(e) => setParams({ resource: e.target.value })}>{Object.entries(resources).map(([key, value]) => <option key={key} value={key}>{value.title}</option>)}</select></div><AdminResourcePage key={selected} title={resource.title} subtitle={`Manage ${resource.title.toLowerCase()} shown across HotelUpWala.`} fetcher={resource.service.list} columns={resource.columns} actions={actions} create={create} edit={edit} /></div>;
}
