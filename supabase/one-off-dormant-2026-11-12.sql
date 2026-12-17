update happenings set status = 'dormant' where status = 'live' and id in (
  '005bcebb-c280-47f5-98b1-26b83ac318d1',
  '1133d25e-7ee0-4d09-99c7-06211cc018f6',
  '358f17e1-fda0-432d-bd0f-68d04208bdc8',
  '3ad57bd2-9147-4cfa-909e-bbcb044c72ef',
  '3c0f22c4-f2cf-4474-aa10-7493bb939842',
  '44b843b4-410f-46bb-afeb-c859f7fe7bd5',
  '5a0917ae-ffc0-454b-8b0b-142ea074f526',
  '63025103-6ed3-4a9c-884f-a8a93b3ea7fe',
  '64586c2a-f05d-491e-a39b-facc3121f10e',
  '67acaa2c-49d3-44a4-a342-2d4f59d0b8aa',
  '68127cfb-4b33-45d9-87ed-cd073aedcb6f',
  '6cbdd3f4-e540-410a-981e-7009c32cd6bb',
  'a09fb37a-fbfc-41e0-abbb-e92a4a4a3529',
  'cc8d5615-6d50-4003-8af5-299e8ab452fd',
  'd250b65b-1398-4c86-b488-51546fb44177',
  'e109114c-7918-45b6-8321-ce97e5aea585',
  'e94aa9fc-f4e0-4372-bec1-f64c5258ddf2',
  'f0815650-9199-49cf-8b89-c26ba2bcde8b',
  'f2c0ddf4-ba18-40a5-a7eb-3c0d7bb9e495',
  'f61b746f-c255-4d14-8289-44db3004beea'
)
returning id, title;
